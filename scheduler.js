import { jobDispatcher, jobCri, jobWatcher } from "./queues/queues.js";
import { jobDispatcherWorker, jobCriWorker, jobWatcherWorker } from "./queues/worker.js";

async function init() {
    Promise.all([
        jobDispatcher.upsertJobScheduler('job-dispatch-scheduler',{
            every: 2 * 1000
        })
    ])
    Promise.all([
        jobCri.upsertJobScheduler('job-cri-scheduler',{
            every: 6 * 1000
        })
    ])
    Promise.all([
        jobWatcher.upsertJobScheduler('job-watch-scheduler',{
            every: 10 * 1000
        })
    ])
}

init();