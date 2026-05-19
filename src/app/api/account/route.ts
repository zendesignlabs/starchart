import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { r2 } from "@/lib/r2";
import { ListObjectsV2Command, DeleteObjectsCommand } from "@aws-sdk/client-s3";

async function deleteAllR2Objects(userId: string): Promise<void> {
  let continuationToken: string | undefined;

  do {
    const listResponse = await r2.send(
      new ListObjectsV2Command({
        Bucket: process.env.R2_BUCKET_NAME!,
        Prefix: `${userId}/`,
        ContinuationToken: continuationToken,
      })
    );

    const contents = listResponse.Contents ?? [];

    if (contents.length > 0) {
      await r2.send(
        new DeleteObjectsCommand({
          Bucket: process.env.R2_BUCKET_NAME!,
          Delete: {
            Objects: contents.map((obj) => ({ Key: obj.Key! })),
            Quiet: true,
          },
        })
      );
    }

    continuationToken = listResponse.IsTruncated ? listResponse.NextContinuationToken : undefined;
  } while (continuationToken);
}

export async function DELETE() {
  try {
    const { data: session } = await auth.getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;

    // Step 1: Delete all owned Prisma rows in FK-safe order (reports before people)
    await prisma.$transaction([
      prisma.report.deleteMany({ where: { userId } }),
      prisma.person.deleteMany({ where: { userId } }),
      prisma.writing.deleteMany({ where: { userId } }),
      prisma.macro.deleteMany({ where: { userId } }),
      prisma.practitionerProfile.deleteMany({ where: { userId } }),
    ]);

    // Step 2: Delete all R2 objects under userId/ prefix
    await deleteAllR2Objects(userId);

    // Step 3: Delete the Neon Auth user account via direct SQL
    // The admin REST API requires a secret key we don't have, so we delete directly
    // from the neon_auth schema (same approach as the admin bootstrap in post-signup)
    await prisma.$executeRaw`DELETE FROM neon_auth.session WHERE "userId" = ${userId}`;
    await prisma.$executeRaw`DELETE FROM neon_auth.account WHERE "userId" = ${userId}`;
    await prisma.$executeRaw`DELETE FROM neon_auth."user" WHERE id = ${userId}`;

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Account deletion error:", error);
    return NextResponse.json({ error: "Account deletion failed" }, { status: 500 });
  }
}
