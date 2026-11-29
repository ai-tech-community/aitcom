import { HubExtrasFrame } from "@/components/hub-extras/hub-extras-frame";
import { redirect } from "next/navigation";
import { getSession } from "@/server/better-auth/server";
import { MyArticlesList } from "@/components/my-articles-list";

export default async function MyArticlesPage() {
  const session = await getSession();
  if (!session?.user) redirect("/auth/signin");

  return (
    <HubExtrasFrame width="standard" className="px-6 py-16 sm:px-12">
      <MyArticlesList />
    </HubExtrasFrame>
  );
}
