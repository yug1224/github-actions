/**
 * FetchAndNotifyUseCase のテスト
 */

import { test, expect } from 'vitest';
import { FetchAndNotifyUseCase } from '../../../src/application/usecases/FetchAndNotifyUseCase.ts';
import type {
  IContentRepository,
  IFeedRepository,
  IImageRepository,
  INotificationRepository,
  ISummaryService,
} from '../../../src/domain/repositories/index.ts';
import { OpenGraphData, Summary, Url } from '../../../src/domain/models/index.ts';
import type { FeedEntry } from '../../../src/types/feedEntry.ts';
import type { ProcessedImageResult } from '../../../src/types/index.ts';
import type { AtpAgent } from '@atproto/api';

class MockImageRepository implements IImageRepository {
  public processCalled = false;

  processImage(_imageUrl: string, _timestamp: number): Promise<ProcessedImageResult> {
    this.processCalled = true;
    return Promise.resolve({
      mimeType: 'image/avif',
      resizedImage: new Uint8Array([0]),
    });
  }
}

/**
 * モックFeedRepository
 */
class MockFeedRepository implements IFeedRepository {
  public fetchLatestItemsCalled = false;
  public saveTimestampCalled = false;
  public savedTimestamp?: number;

  fetchLatestItems(_feedUrl: string): Promise<FeedEntry[]> {
    this.fetchLatestItemsCalled = true;
    return Promise.resolve([
      {
        id: 'test-id-1',
        title: { value: 'Test Article' },
        links: [{ href: 'https://example.com/article' }],
        published: new Date('2025-01-01'),
      } as FeedEntry,
    ]);
  }

  getLastFetchedTimestamp(): Promise<number> {
    return Promise.resolve(0);
  }

  saveLastFetchedTimestamp(timestamp: number): Promise<void> {
    this.saveTimestampCalled = true;
    this.savedTimestamp = timestamp;
    return Promise.resolve();
  }
}

/**
 * モックContentRepository
 */
class MockContentRepository implements IContentRepository {
  public extractCalled = false;
  public fetchOgpCalled = false;

  extractArticleContent(_url: Url): Promise<string> {
    this.extractCalled = true;
    return Promise.resolve('Test article content');
  }

  fetchOpenGraphData(_url: Url): Promise<OpenGraphData> {
    this.fetchOgpCalled = true;
    return Promise.resolve(
      OpenGraphData.create({
        title: 'Test OGP Title',
        description: 'Test OGP Description',
        image: 'https://example.com/image.jpg',
      }),
    );
  }
}

/**
 * モックSummaryService
 */
class MockSummaryService implements ISummaryService {
  public generateCalled = false;

  generateSummary(_textContent: string, _url?: Url): Promise<Summary | null> {
    this.generateCalled = true;
    return Promise.resolve(Summary.create('これはテスト要約です'));
  }
}

/**
 * モックNotificationRepository
 */
class MockNotificationRepository implements INotificationRepository {
  public blueskyCallCount = 0;
  public webhookCallCount = 0;
  public processedLinks: string[] = [];

  publishToBluesky(params: {
    agent: unknown;
    richText: unknown;
    title: string;
    link: string;
    mimeType?: string;
    image?: Uint8Array;
  }): Promise<void> {
    this.blueskyCallCount++;
    this.processedLinks.push(params.link);
    return Promise.resolve();
  }

  sendWebhookNotification(_message: string, _webhookUrl?: string): Promise<void> {
    this.webhookCallCount++;
    return Promise.resolve();
  }
}

/**
 * モックAtpAgent
 */
function createMockAgent(): AtpAgent {
  return {
    com: {
      atproto: {
        repo: {
          uploadBlob: () => Promise.resolve({ success: true }),
          createRecord: () => Promise.resolve({ success: true }),
        },
      },
    },
  } as AtpAgent;
}

test('FetchAndNotifyUseCase - フィード取得と通知が正常に完了する', async () => {
  const feedRepo = new MockFeedRepository();
  const contentRepo = new MockContentRepository();
  const summaryService = new MockSummaryService();
  const notificationRepo = new MockNotificationRepository();
  const imageRepo = new MockImageRepository();

  const useCase = new FetchAndNotifyUseCase(feedRepo, contentRepo, summaryService, notificationRepo, imageRepo);

  const mockAgent = createMockAgent();
  await useCase.execute('https://example.com/feed', mockAgent, undefined);

  // 各リポジトリのメソッドが呼ばれたことを確認
  expect(feedRepo.fetchLatestItemsCalled).toBeTruthy();
  expect(feedRepo.saveTimestampCalled).toBeTruthy();
  expect(contentRepo.extractCalled).toBeTruthy();
  expect(contentRepo.fetchOgpCalled).toBeTruthy();
  expect(summaryService.generateCalled).toBeTruthy();
  expect(notificationRepo.blueskyCallCount).toBe(1);
  expect(notificationRepo.webhookCallCount).toBe(1);
});

test('FetchAndNotifyUseCase - フィードが空の場合は何もしない', async () => {
  class EmptyFeedRepository implements IFeedRepository {
    fetchLatestItems(_feedUrl: string): Promise<FeedEntry[]> {
      return Promise.resolve([]);
    }
    getLastFetchedTimestamp(): Promise<number> {
      return Promise.resolve(0);
    }
    saveLastFetchedTimestamp(_timestamp: number): Promise<void> {
      return Promise.resolve();
    }
  }

  const feedRepo = new EmptyFeedRepository();
  const contentRepo = new MockContentRepository();
  const summaryService = new MockSummaryService();
  const notificationRepo = new MockNotificationRepository();
  const imageRepo = new MockImageRepository();

  const useCase = new FetchAndNotifyUseCase(feedRepo, contentRepo, summaryService, notificationRepo, imageRepo);

  const mockAgent = createMockAgent();
  await useCase.execute('https://example.com/feed', mockAgent, undefined);

  // 何も処理されないことを確認
  expect(contentRepo.extractCalled, 'extractArticleContent は呼ばれないべき').toBeFalsy();
  expect(summaryService.generateCalled, 'generateSummary は呼ばれないべき').toBeFalsy();
  expect(notificationRepo.blueskyCallCount).toBe(0);
});

test('FetchAndNotifyUseCase - 処理時間予算に達した場合は打ち切られる', async () => {
  class MultipleFeedRepository implements IFeedRepository {
    fetchLatestItems(_feedUrl: string): Promise<FeedEntry[]> {
      return Promise.resolve(
        Array.from({ length: 5 }, (_, i) => ({
          id: `test-id-${i}`,
          title: { value: `Article ${i}` },
          links: [{ href: `https://example.com/article-${i}` }],
          published: new Date('2025-01-01'),
        })) as FeedEntry[],
      );
    }
    getLastFetchedTimestamp(): Promise<number> {
      return Promise.resolve(0);
    }
    saveLastFetchedTimestamp(_timestamp: number): Promise<void> {
      return Promise.resolve();
    }
  }

  const feedRepo = new MultipleFeedRepository();
  const contentRepo = new MockContentRepository();
  const summaryService = new MockSummaryService();
  const notificationRepo = new MockNotificationRepository();
  const imageRepo = new MockImageRepository();

  const useCase = new FetchAndNotifyUseCase(feedRepo, contentRepo, summaryService, notificationRepo, imageRepo);

  const mockAgent = createMockAgent();
  // 予算0msで即座に打ち切り
  await useCase.execute('https://example.com/feed', mockAgent, undefined, 0);

  expect(notificationRepo.blueskyCallCount).toBe(0);
  expect(notificationRepo.webhookCallCount).toBe(0);
});

test('FetchAndNotifyUseCase - 古い順に処理される', async () => {
  class OrderedFeedRepository implements IFeedRepository {
    fetchLatestItems(_feedUrl: string): Promise<FeedEntry[]> {
      // RssFeedClient は古い順で返す
      return Promise.resolve([
        {
          id: 'oldest',
          title: { value: 'Oldest' },
          links: [{ href: 'https://example.com/article-oldest' }],
          published: new Date('2025-01-01'),
        },
        {
          id: 'middle',
          title: { value: 'Middle' },
          links: [{ href: 'https://example.com/article-middle' }],
          published: new Date('2025-01-02'),
        },
        {
          id: 'newest',
          title: { value: 'Newest' },
          links: [{ href: 'https://example.com/article-newest' }],
          published: new Date('2025-01-03'),
        },
      ] as FeedEntry[]);
    }
    getLastFetchedTimestamp(): Promise<number> {
      return Promise.resolve(0);
    }
    saveLastFetchedTimestamp(_timestamp: number): Promise<void> {
      return Promise.resolve();
    }
  }

  const feedRepo = new OrderedFeedRepository();
  const contentRepo = new MockContentRepository();
  const summaryService = new MockSummaryService();
  const notificationRepo = new MockNotificationRepository();
  const imageRepo = new MockImageRepository();

  const useCase = new FetchAndNotifyUseCase(feedRepo, contentRepo, summaryService, notificationRepo, imageRepo);

  const mockAgent = createMockAgent();
  await useCase.execute('https://example.com/feed', mockAgent, undefined);

  expect(notificationRepo.processedLinks).toEqual([
    'https://example.com/article-oldest',
    'https://example.com/article-middle',
    'https://example.com/article-newest',
  ]);
});

test('FetchAndNotifyUseCase - 複数アイテム処理後に最大 published を保存する', async () => {
  const oldestPublished = new Date('2025-01-01').getTime();
  const middlePublished = new Date('2025-01-02').getTime();
  const newestPublished = new Date('2025-01-03').getTime();

  class MaxTimestampFeedRepository implements IFeedRepository {
    public savedTimestamp?: number;
    private lastSaved = 0;

    fetchLatestItems(_feedUrl: string): Promise<FeedEntry[]> {
      return Promise.resolve([
        {
          id: 'oldest',
          title: { value: 'Oldest' },
          links: [{ href: 'https://example.com/article-oldest' }],
          published: new Date(oldestPublished),
        },
        {
          id: 'middle',
          title: { value: 'Middle' },
          links: [{ href: 'https://example.com/article-middle' }],
          published: new Date(middlePublished),
        },
        {
          id: 'newest',
          title: { value: 'Newest' },
          links: [{ href: 'https://example.com/article-newest' }],
          published: new Date(newestPublished),
        },
      ] as FeedEntry[]);
    }

    getLastFetchedTimestamp(): Promise<number> {
      return Promise.resolve(this.lastSaved);
    }

    saveLastFetchedTimestamp(timestamp: number): Promise<void> {
      this.lastSaved = timestamp;
      this.savedTimestamp = timestamp;
      return Promise.resolve();
    }
  }

  const feedRepo = new MaxTimestampFeedRepository();
  const contentRepo = new MockContentRepository();
  const summaryService = new MockSummaryService();
  const notificationRepo = new MockNotificationRepository();
  const imageRepo = new MockImageRepository();

  const useCase = new FetchAndNotifyUseCase(feedRepo, contentRepo, summaryService, notificationRepo, imageRepo);

  const mockAgent = createMockAgent();
  await useCase.execute('https://example.com/feed', mockAgent, undefined);

  expect(feedRepo.savedTimestamp).toBe(newestPublished);
});

test('FetchAndNotifyUseCase - 既存タイムスタンプより小さい値は保存しない', async () => {
  const existingTimestamp = new Date('2025-06-01').getTime();
  const itemPublished = new Date('2025-01-01').getTime();

  class PrevTimestampFeedRepository implements IFeedRepository {
    public savedTimestamp?: number;
    private lastSaved = existingTimestamp;

    fetchLatestItems(_feedUrl: string): Promise<FeedEntry[]> {
      return Promise.resolve([
        {
          id: 'old-item',
          title: { value: 'Old Item' },
          links: [{ href: 'https://example.com/article-old' }],
          published: new Date(itemPublished),
        },
      ] as FeedEntry[]);
    }

    getLastFetchedTimestamp(): Promise<number> {
      return Promise.resolve(this.lastSaved);
    }

    saveLastFetchedTimestamp(timestamp: number): Promise<void> {
      this.lastSaved = timestamp;
      this.savedTimestamp = timestamp;
      return Promise.resolve();
    }
  }

  const feedRepo = new PrevTimestampFeedRepository();
  const contentRepo = new MockContentRepository();
  const summaryService = new MockSummaryService();
  const notificationRepo = new MockNotificationRepository();
  const imageRepo = new MockImageRepository();

  const useCase = new FetchAndNotifyUseCase(feedRepo, contentRepo, summaryService, notificationRepo, imageRepo);

  const mockAgent = createMockAgent();
  await useCase.execute('https://example.com/feed', mockAgent, undefined);

  expect(feedRepo.savedTimestamp).toBe(existingTimestamp);
});
