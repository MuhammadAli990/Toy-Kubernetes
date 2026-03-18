import { Worker } from 'bullmq';
import { db } from '../db/index.js';
import { jobsTable } from '../db/schema.js';
import { sql, inArray, eq } from 'drizzle-orm';
import Docker from 'dockerode';

const docker = new Docker({socketPath: '/var/run/docker.sock'});

export const jobDispatcherWorker = new Worker('job-dispatcher', async job => {
    console.log("Job dispatcher worker: Checking for submitted jobs");
    await db.transaction(async tx => {
        const statement = sql`
            SELECT id FROM ${jobsTable}
            WHERE state='submitted' OR state='failed'
            ORDER BY ${jobsTable.createdAt} ASC
            FOR UPDATE SKIP LOCKED
            LIMIT 5
        `
        const result = await tx.execute(statement);
        const jobIds = result.rows.map(row => row.id);

        console.log(jobIds);

        // todo: check if compute is available
        if(jobIds.length > 0) {
            console.log(`Moving ${jobIds.length} jobs to runable state`);
            await tx.update(jobsTable).set({ state: 'runable' })
            .where(inArray(jobsTable.id, jobIds));
        }
    },{accessMode:'read write', isolationLevel:'read committed'})
},{
    connection: {
        host: 'localhost',
        port: 6379
    }
})


export const jobCriWorker = new Worker('job-cri',async ()=>{
    await db.transaction(async tx => {
        console.log("Job Cri Worker: Checking for runable jobs");
        const statement = sql`
            SELECT id FROM ${jobsTable}
            WHERE state='runable'
            ORDER BY ${jobsTable.createdAt} ASC
            FOR UPDATE SKIP LOCKED
            LIMIT 1
        `
        const result = await tx.execute(statement);
        const jobIds = result.rows.map(row => row.id);

        console.log(`Moving ${jobIds.length} jobs to the running state.`)
        console.log(jobIds);

        for (const jobId of jobIds){
            try{
                const [job] = await db.select().from(jobsTable).where(eq(jobsTable.id, jobId));
                const images = await docker.listImages({
                    filters:{
                        reference: [`${job.image}`]
                    }
                })
                if(images.length === 0){
                    console.log(`Pulling image: ${job.image}`);
                    await new Promise(async (res)=>{
                        const stream = await docker.pull(`${job.image}`);
                        docker.modem.followProgress(stream,()=>{
                            res();
                        })
                    })
                }
                console.log(job)
                const container = docker.createContainer({
                    Image: `${job.image}`,
                    Tty:false,
                    Cmd: job.cmd,
                    Env: job.env,
                    HostConfig: {
                        AutoRemove: false
                    }
                })
                container.then(async c => {
                    c.start()
                    console.log("container is up and running.")
                    await tx.update(jobsTable).set({ state: 'running', containerId: c.id })
                    .where(inArray(jobsTable.id, jobIds));
                })
            }
            catch(err){
                console.error(`Error processing job ${jobId}:`, err);
                
                await tx.update(jobsTable)
                .set({ state: 'failed' })
                .where(eq(jobsTable.id, jobId));
            }
        }
    },{accessMode:'read write', isolationLevel:'read committed'})
},{
    connection:{
        host: 'localhost',
        port: 6379
    }
})


export const jobWatcherWorker = new Worker('job-watcher', async ()=>{
    await db.transaction(async tx => {
        console.log("Job watcher worker: Checking for running jobs");
        const statement = sql`
            SELECT id FROM ${jobsTable}
            WHERE state='running'
            ORDER BY ${jobsTable.createdAt} ASC
            FOR UPDATE SKIP LOCKED
        `
        const result = await tx.execute(statement);
        const jobIds = result.rows.map(row => row.id);


        for (const jobId of jobIds){
            const [job] = await db.select().from(jobsTable).where(eq(jobsTable.id, jobId));
            if (job.containerId){
                const container = docker.getContainer(job.containerId);
                const containerStatus = await container.inspect();

                // crashed
                if(containerStatus.State.ExitCode != 0){
                    console.log(`Container has failed. Marking job: ${jobId} as failed.`);
                    await tx.update(jobsTable).set({state:'failed', containerId: null})
                    .where(eq(jobsTable.id,jobId))
                    await container.remove();
                }

                // stopped normally
                else if(containerStatus.State.Status === "exited"){
                    console.log(`Container has exited. Marking job: ${jobId} as completed.`);
                    await tx.update(jobsTable).set({ state: 'completed', containerId: null })
                    .where(eq(jobsTable.id, jobId));
                    await container.remove();
                }
            }   
        }
    },{accessMode:'read write', isolationLevel:'read committed'})
},{
    connection: {
        host: 'localhost',
        port: 6379
    }
})