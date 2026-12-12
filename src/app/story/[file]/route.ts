import { edition, pages } from "../edition";

export const dynamic = "force-static";
export const dynamicParams = false;
export async function generateStaticParams() {
  return (await pages()).map(file => ({ file }));
}
export async function GET(_req: Request, context: { params: Promise<{ file: string }> }) {
  return edition((await context.params).file);
}
