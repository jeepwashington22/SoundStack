import assert from 'node:assert/strict';
import test from 'node:test';
import { Types } from 'mongoose';
import { buildWrappedPipeline } from './wrapped.service.js';

test('Wrapped aggregation is bounded to a year and qualifying listens', () => {
  const userId = new Types.ObjectId();
  const pipeline = buildWrappedPipeline(userId, 2026);
  const match = pipeline[0];
  assert.ok(match && '$match' in match);
  assert.equal(match.$match.userId, userId);
  assert.equal(match.$match.listenedSeconds.$gt, 30);
  assert.equal(match.$match.playedAt.$gte.getTime(), Date.UTC(2026, 0, 1));
  assert.equal(match.$match.playedAt.$lt.getTime(), Date.UTC(2027, 0, 1));

  const facetStage = pipeline[1];
  assert.ok(facetStage && '$facet' in facetStage);
  assert.ok(facetStage.$facet.totals);
  assert.ok(facetStage.$facet.topSongs);
  assert.ok(facetStage.$facet.topGenres);
  assert.ok(facetStage.$facet.topArtists);
});
