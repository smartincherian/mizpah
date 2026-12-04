import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MembersOnly } from "@/components/MembersOnly";
import { PostCard } from "@/components/PostCard";
import { getCurrentUser } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { getPost } from "@/lib/posts";

export const metadata: Metadata = { title: "Post", robots: { index: false, follow: false } };

export default async function PostPage({ params }: PageProps<"/community/posts/[id]">) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return <MembersOnly next={`/community/posts/${id}`} />;
  const postId = Number(id);
  if (!Number.isInteger(postId) || postId <= 0) notFound();
  const [post, locale] = await Promise.all([getPost(user.id, postId), getLocale()]);
  if (!post) notFound();
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href="/community" className="link font-bold">← Community</Link>
      <PostCard post={post} locale={locale} full />
    </div>
  );
}
