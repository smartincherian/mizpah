import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PostComposer } from "@/components/PostComposer";
import { SubmitButton } from "@/components/FormBits";
import { requireUser } from "@/lib/auth";
import { deletePost } from "@/lib/actions";
import { getPost } from "@/lib/posts";

export const metadata: Metadata = { title: "Edit post", robots: { index: false, follow: false } };

export default async function EditPostPage({ params }: PageProps<"/community/posts/[id]/edit">) {
  const { id } = await params;
  const user = await requireUser(`/community/posts/${id}/edit`);
  const postId = Number(id);
  if (!Number.isInteger(postId) || postId <= 0) notFound();
  const post = await getPost(user.id, postId);
  if (!post || !post.is_mine || post.hidden_at) notFound();
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href={`/community/posts/${post.id}`} className="link font-bold">← Back to the post</Link>
      <h1 className="h-display text-[clamp(30px,4.5vw,42px)]">Edit post</h1>
      <PostComposer initial={post} />
      <form action={deletePost} className="card flex flex-wrap items-center justify-between gap-3 p-5">
        <input type="hidden" name="id" value={post.id} />
        <span className="text-ink-soft">Delete this post for good. This can&apos;t be undone.</span>
        <SubmitButton className="btn-quiet text-danger">Delete post</SubmitButton>
      </form>
    </div>
  );
}
