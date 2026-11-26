import express from 'express';
import cors from 'cors';
import { randomUUID } from "crypto";

const app = express();

app.use(cors());
app.use(express.json());

const WAIT_TIMEOUT_MS = 20 * 1000; // 20 seconds

const jobs = {};

app.post('/result/:id', async (req, res) => {
	const jobId = req.params.id;
	if (!(jobId in jobs)) {
		res.sendStatus(404);
		return;
	}

	/* This should not happen.
	 * The runner called back before the hand shake, or after
	 * the acceptance and before the registration operations.
	 * or after the acceptance and before the registration operations.
	 * A way to avoid all that, is to create the waitPromise before
	 * even calling the runner. Not sure whether i want ot do that.
	 */
	if (!jobs[jobId].resolve) {
		console.log("Job not ready");
		res.sendStatus(500);
		return;
	}

	jobs[jobId].data = req.body;
	jobs[jobId].resolve();
	res.sendStatus(200);
});

app.post('/run', async (req, res) => {
	const { code, lang } = req.body;

	let jobId;
	try {
		jobId = randomUUID();
		jobs[jobId] = {};

		const response = await fetch('http://localhost:8000/run', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ jobId, code, lang }),
		});

		if (response.status !== 202)
			throw new Error(`Couldn't register a job. runner service returned ${response.status}`);

		const waitPromise = new Promise(resolve => {
			jobs[jobId].resolve = resolve;
			console.log("Waiting for runner service to callback...");
		});

		const timeoutPromise = new Promise((_, reject) => {
			setTimeout(() => reject(new Error("Waiting for runner timedout")), WAIT_TIMEOUT_MS);
		});

		await Promise.race([waitPromise, timeoutPromise]);

		if (jobs[jobId].data.status === "failed")
			throw new Error(`runner service failed: ${jobs[jobId].data.error}`);

		res.json({ output: jobs[jobId].data.output });
	} catch (err) {
		console.log(err);
		res.status(500).json({ error: "Something went wrong." });
	} finally {
		if (jobId)
			delete jobs[jobId];
	}
});

app.listen(5000, () => console.log('Server Started On Port 5000'));  
