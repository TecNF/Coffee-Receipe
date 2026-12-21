import { EditRecipe } from "@/components/EditRecipe";

// This route reads dynamic params per request — allow blocking instead of prerendering.
export const instant = false;

export default async function EditRecipePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <EditRecipe id={Number(id)} />;
}
