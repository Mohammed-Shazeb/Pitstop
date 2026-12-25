import { cronJobs } from 'convex/server';
import { internal } from './_generated/api';

const crons = cronJobs();

crons.interval('cleanup expired smoke sessions', { minutes: 1 }, internal.smokeNode.sweepExpired, {});
crons.interval('cleanup expired live sessions', { minutes: 1 }, internal.liveNode.sweepExpiredLive, {});

export default crons;
