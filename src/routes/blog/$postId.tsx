import { createFileRoute, notFound } from "@tanstack/react-router";
import {
  Calendar,
  User,
  ArrowRight,
  Share2,
  Facebook,
  Twitter,
  Linkedin,
  Mail,
  Download,
} from "lucide-react";
import { Header } from "@/components/site/Header";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { Link } from "@tanstack/react-router";
import {
  SITE_URL,
  getBlogById,
  stripTags,
  useBlogDetailQuery,
  useBlogsQuery,
  type BlogPost,
} from "@/lib/api";

function toPlainText(html: string) {
  return stripTags(html)
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

export const Route = createFileRoute("/blog/$postId")({
  beforeLoad: ({ params }) => {
    return { postId: params.postId };
  },
  loader: async ({ params, context }) => {
    const post = await context.queryClient.ensureQueryData({
      queryKey: ["blog", params.postId],
      queryFn: () => getBlogById(params.postId),
    });
    if (!post) throw notFound();
    return { post };
  },
  head: ({ params, loaderData }) => {
    const post = loaderData?.post;
    const url = `${SITE_URL}/blog/${params.postId}`;
    if (!post) {
      return { meta: [{ title: "Blog Article — NKE Floors" }] };
    }
    const description = toPlainText(post.short_description || post.excerpt || "").slice(0, 160);
    return {
      meta: [
        { title: `${post.title} — NKE Floors` },
        { name: "description", content: description },
        { property: "og:type", content: "article" },
        { property: "og:title", content: post.title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        ...(post.image ? [{ property: "og:image", content: post.image }] : []),
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  component: Page,
});

function Page() {
  const { postId } = Route.useRouteContext();
  const { data: apiPost, isLoading } = useBlogDetailQuery(postId);
  const { data: allBlogs } = useBlogsQuery();

  if (isLoading) {
    return (
      <main className="bg-background text-foreground min-h-screen">
        <Header />
        <div className="py-32 text-center text-muted-foreground">
          Loading article...
        </div>
      </main>
    );
  }

  if (!apiPost) {
    return (
      <main className="bg-background text-foreground min-h-screen">
        <Header />
        <div className="py-32 text-center">
          <h2 className="text-2xl font-serif text-primary">Article Not Found</h2>
          <p className="mt-2 text-muted-foreground">The requested blog post could not be found.</p>
          <div className="mt-6">
            <Link to="/blog" className="text-sm font-medium text-gold hover:underline">
              ← Back to All Articles
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const post = {
    id: String(apiPost.id),
    title: apiPost.title,
    excerpt: apiPost.short_description || apiPost.excerpt || "",
    content: (apiPost as any).text || apiPost.content || apiPost.short_description || "",
    category: apiPost.category ? (typeof apiPost.category === 'object' ? apiPost.category.name : apiPost.category) : "Restoration",
    author: apiPost.author || "NKE Floorcare Team",
    date: apiPost.formatted_date || apiPost.date || "2025",
    image: apiPost.image || "",
    pdf_link: apiPost.pdf_link,
  };

  const otherPosts = (allBlogs || [])
    .filter((b) => String(b.id) !== String(apiPost.id) && b.slug !== apiPost.slug)
    .slice(0, 3);

  return (
    <main className="bg-background text-foreground">
      <Header />
      <BlogArticle post={post} recommendedPosts={otherPosts} />
    </main>
  );
}

/* ============ BLOG ARTICLE ============ */
function BlogArticle({
  post,
  recommendedPosts,
}: {
  post: {
    id: string;
    title: string;
    excerpt: string;
    content: string;
    category: string;
    author: string;
    date: string;
    image: string;
    pdf_link?: string | null;
  };
  recommendedPosts: BlogPost[];
}) {
  return (
    <article className="pt-40 pb-20">
      {/* Hero Section */}
      <div className="mx-auto max-w-7xl px-6 lg:px-10">
        <div className="text-[10px] uppercase tracking-widest text-gold mb-4">
          {post.category}
        </div>
        <h1 className="font-serif text-5xl md:text-6xl text-primary leading-[1.1]">
          {post.title}
        </h1>
        <div className="mt-8 h-px w-16 bg-gold" />

        {/* Meta Info */}
        <div className="mt-8 flex flex-wrap items-center gap-6 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            {post.date}
          </div>
          <div className="flex items-center gap-2">
            <User className="h-4 w-4" />
            {post.author}
          </div>
          {/* <div className="flex items-center gap-2 ml-auto">
            <Share2 className="h-4 w-4" />
            <span>Share</span>
          </div> */}
        </div>
      </div>

      {/* Content */}
      <div className="mx-auto max-w-7xl px-6 lg:px-10 mt-12">
        <div className="grid lg:grid-cols-12 gap-12">
          {/* Main Content */}
          <div className="lg:col-span-8">
            <div className="">
              {/* Left Side: Image */}
              {post.image && (
                <div className="w-full  shrink-0 mb-5">
                  <img
                    src={post.image}
                    alt={post.title}
                    className="w-full h-auto max-h-[500px] object-cover rounded-sm"
                    loading="lazy"
                  />
                </div>
              )}
              
              {/* Right Side: Content & Button */}
              <div className="w-full md:flex-1 prose prose-lg max-w-none">
                {/<[a-z][\s\S]*>/i.test(post.content) ? (
                  <div className="summernote-content text-lg text-muted-foreground" dangerouslySetInnerHTML={{ __html: post.content }} />
                ) : (
                  post.content.split("\n\n").map((paragraph, idx) => {
                    if (paragraph.startsWith("##")) {
                      return (
                        <h2
                          key={idx}
                          className="mt-8 mb-4 font-serif text-3xl text-primary first:mt-0"
                        >
                          {paragraph.replace("## ", "")}
                        </h2>
                      );
                    }
                    if (paragraph.startsWith("-")) {
                      return (
                        <ul key={idx} className="list-disc list-inside space-y-2 text-muted-foreground">
                          {paragraph.split("\n").map((item, i) => (
                            <li key={i} className="leading-relaxed">
                              {item.replace("- ", "")}
                            </li>
                          ))}
                        </ul>
                      );
                    }
                    return (
                      <p
                        key={idx}
                        className="text-muted-foreground leading-relaxed text-lg first:mt-0"
                      >
                        {paragraph}
                      </p>
                    );
                  })
                )}
                
                {post.pdf_link && (
                  <div className="mt-8 pt-6 border-t border-border">
                    <a
                      href={post.pdf_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-sm bg-gold px-7 py-4 text-sm font-medium text-white hover:bg-gold/90 transition-colors shadow-soft"
                    >
                      <Download className="h-4 w-4" />
                      View PDF Guide
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-4 sticky top-24 h-fit">
            {/* Share Section */}
            {/* <div className="border border-border bg-card rounded-sm p-8">
              <h3 className="font-serif text-xl text-primary mb-6">
                Share This Article
              </h3>
              <div className="flex gap-4">
                {[
                  { i: Facebook, label: "Facebook", url: "#" },
                  { i: Twitter, label: "Twitter", url: "#" },
                  { i: Linkedin, label: "LinkedIn", url: "#" },
                  { i: Mail, label: "Email", url: "#" },
                ].map((s) => (
                  <a
                    key={s.label}
                    href={s.url}
                    aria-label={`Share on ${s.label}`}
                    className="h-10 w-10 rounded-sm border border-border flex items-center justify-center hover:border-gold hover:bg-gold/5 transition-colors"
                  >
                    <s.i className="h-4 w-4 text-gold" />
                  </a>
                ))}
              </div>
            </div> */}

            {/* Author Box */}
            <div className="mt-8 border border-border bg-card rounded-sm p-8">
              <h3 className="font-serif text-lg text-primary mb-4">
                About the Author
              </h3>
              <div className="h-12 w-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-serif text-lg mb-4">
                {post.author
                  .split(" ")
                  .map((x) => x[0])
                  .join("")}
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {post.author} is part of the NKE Floors expertise team, sharing
                insights on stone restoration, maintenance, and design.
              </p>
            </div>

            {/* Related Articles Button */}
            <div className="mt-8">
              <a
                href="/blog"
                className="block w-full text-center rounded-sm border border-border px-6 py-3 text-sm font-medium text-primary hover:border-gold hover:bg-gold/5 transition-colors"
              >
                ← Back to Blog
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Related Articles */}
      <section className="mt-28 py-28 bg-card border-y border-border">
        <div className="mx-auto max-w-7xl px-6 lg:px-10">
          <SectionHeader
            eyebrow="More Articles"
            title="Related Reading"
            intro="Explore similar articles and continue learning about stone restoration."
          />

          <div className="mt-16 grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {recommendedPosts.map((relatedPost) => (
              <Link
                key={relatedPost.id}
                to={`/blog/${relatedPost.id}`}
                className="group border border-border bg-background rounded-sm overflow-hidden hover:border-gold transition-all hover:shadow-elevated"
              >
                <div className="aspect-[4/3] overflow-hidden">
                  <img
                    src={relatedPost.image || ""}
                    alt={relatedPost.title}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                    loading="lazy"
                  />
                </div>
                <div className="p-6">
                  <div className="text-[10px] uppercase tracking-widest text-gold">
                    {relatedPost.category ? (typeof relatedPost.category === 'object' ? relatedPost.category.name : relatedPost.category) : "Restoration"}
                  </div>
                  <h3 className="mt-3 font-serif text-lg text-primary line-clamp-2">
                    {relatedPost.title}
                  </h3>
                  <div 
                    className="mt-3 text-sm text-muted-foreground line-clamp-2 prose prose-sm max-w-none [&>p]:mb-0"
                    dangerouslySetInnerHTML={{ __html: relatedPost.excerpt || "" }}
                  />
                  <span className="mt-6 inline-flex items-center gap-2 text-xs font-medium text-primary group-hover:text-gold transition-colors">
                    Read More <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Newsletter CTA */}
      <section className="py-20 bg-primary text-primary-foreground">
        <div className="mx-auto max-w-2xl px-6 lg:px-10 text-center">
          <h2 className="font-serif text-4xl md:text-5xl leading-tight">
            Stay Updated
          </h2>
          <p className="mt-6 text-lg text-primary-foreground/75">
            Subscribe to our blog for insights on stone restoration, maintenance tips, and industry trends.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              alert("Thank you for subscribing!");
            }}
            className="mt-10 flex gap-3 max-w-md mx-auto"
          >
            <input
              type="email"
              placeholder="Enter your email"
              required
              className="flex-1 rounded-sm px-4 py-3 text-foreground bg-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-gold focus:ring-offset-2 focus:ring-offset-primary"
            />
            <button
              type="submit"
              className="rounded-sm bg-gold px-6 py-3 text-sm font-medium text-gold-foreground hover:bg-gold/90 transition-colors"
            >
              Subscribe
            </button>
          </form>
        </div>
      </section>
    </article>
  );
}

