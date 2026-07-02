import { app } from "./server";

const port = Number(process.env.PORT ?? 8770);

export default { port, fetch: app.fetch };
