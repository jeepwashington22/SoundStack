import assert from 'node:assert/strict';
import test from 'node:test';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/soundstack-test';
process.env.JWT_SECRET = 'test-secret-that-is-long-enough-for-validation';
process.env.JAMENDO_CLIENT_ID = 'test-client-id';

const { searchJamendoCatalog } = await import('./jamendo.service.js');

test('Jamendo catalog builds a paged request and maps licensed track metadata', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl: URL | undefined;
  globalThis.fetch = async (input) => {
    requestUrl = new URL(input.toString());
    return new Response(JSON.stringify({
      headers: { status: 'success' },
      results: [{
        id: 123,
        name: 'Test Song',
        artist_name: 'Test Artist',
        album_name: '',
        duration: 181,
        audio: 'https://audio.example/test-song.mp3',
        image: 'https://images.example/test-song.jpg',
        album_image: '',
        shareurl: 'https://www.jamendo.com/track/123',
        license_ccurl: 'https://creativecommons.org/licenses/by/4.0/',
        musicinfo: { tags: { genres: ['indie', 'pop'] } }
      }]
    }), { headers: { 'content-type': 'application/json' } });
  };

  try {
    const page = await searchJamendoCatalog({ query: 'test song', genre: 'indie', page: 4, limit: 1 });
    assert.ok(requestUrl);
    assert.equal(requestUrl.searchParams.get('client_id'), 'test-client-id');
    assert.equal(requestUrl.searchParams.get('search'), 'test song');
    assert.equal(requestUrl.searchParams.get('tags'), 'indie');
    assert.equal(requestUrl.searchParams.get('include'), 'licenses musicinfo');
    assert.equal(requestUrl.searchParams.get('type'), 'single albumtrack');
    assert.equal(requestUrl.searchParams.get('offset'), '3');
    assert.deepEqual(page.data[0], {
      _id: 'jamendo:123',
      title: 'Test Song',
      artist: 'Test Artist',
      albumTitle: null,
      genres: ['indie', 'pop'],
      durationSeconds: 181,
      coverUrl: 'https://images.example/test-song.jpg',
      audioUrl: 'https://audio.example/test-song.mp3',
      providerUrl: 'https://www.jamendo.com/track/123',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/'
    });
    assert.equal(page.hasMore, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
