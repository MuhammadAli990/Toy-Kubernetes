import {Queue} from 'bullmq';

// Schedulers
export const jobDispatcher = new Queue('job-dispatcher', {
    connection: {
        host: 'localhost',
        port: 6379
    }
});

export const jobCri = new Queue('job-cri', {
    connection: {
        host: 'localhost',
        port: 6379
    }
})

export const jobWatcher = new Queue('job-watcher',{
    connection: {
        host: 'localhost',
        port: 6379
    }
})