import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createClassroomServer } from "./classroom-server";

createClassroomServer().connect(new StdioServerTransport()).catch(() => {
  console.error("Unable to start the Asterweave classroom tools.");
  process.exit(1);
});
