import { unauthorized, userFromRequest } from "@/lib/auth";

export async function GET(req: Request): Promise<Response> {
  const user = userFromRequest(req);
  if (!user) return unauthorized();
  return Response.json({ user });
}
