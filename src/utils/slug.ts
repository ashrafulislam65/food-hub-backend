import { ObjectLiteral, Repository } from "typeorm";

export async function uniqueSlug<T extends ObjectLiteral>(
  repo: Repository<T>,
  text: string,
  ignoreId?: number,
) {
  const base =
    text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "item";

  let slug = base;
  for (let i = 2; ; i++) {
    const found = await repo.findOneBy({ slug } as any);
    if (!found || found.id === ignoreId) return slug;
    slug = `${base}-${i}`;
  }
}