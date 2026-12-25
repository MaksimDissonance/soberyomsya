"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { requireCompleteActionUser } from "@/lib/auth/action-guards";
import { blockUser, unblockUser } from "@/lib/social/blocks";
import { errorToFormState, formString, type FormState } from "@/lib/forms";

export async function blockUserAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  void _prev;
  const targetUserId = formString(formData, "targetUserId");
  const user = await requireCompleteActionUser(`/users/${targetUserId}`);

  try {
    blockUser(getDb(), user.id, targetUserId, new Date());
  } catch (error) {
    return errorToFormState(error);
  }

  revalidatePath("/", "layout");
  redirect("/?notice=blocked");
}

export async function unblockUserAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  void _prev;
  const targetUserId = formString(formData, "targetUserId");
  const user = await requireCompleteActionUser("/me");

  try {
    unblockUser(getDb(), user.id, targetUserId);
  } catch (error) {
    return errorToFormState(error);
  }

  revalidatePath("/me");
  redirect("/me?notice=unblocked");
}
