import QuoteApp from "./quote-app";
import { requireChatGPTUser } from "./chatgpt-auth";
export const dynamic = "force-dynamic";
export default async function Home() {
  const user = await requireChatGPTUser("/");
  return <QuoteApp userKey={user.userId} />;
}
