import { issueSignedToken } from "@vercel/blob";
import {
  handleUploadPresigned,
  type HandleUploadPresignedBody,
} from "@vercel/blob/client";
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const MAX_RESUME_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Presigned client-upload route for applicant resumes (Vercel Blob).
 * Uses OIDC or BLOB_READ_WRITE_TOKEN via issueSignedToken — handleUpload's
 * client-token flow requires a long-lived read-write token and fails when
 * the store is OIDC-only (common on Production).
 */
export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json()) as HandleUploadPresignedBody;

  try {
    const jsonResponse = await handleUploadPresigned({
      body,
      request,
      getSignedToken: async (pathname) => {
        const { userId } = await auth();
        if (!userId) {
          throw new Error("You must be signed in to upload a resume.");
        }

        const lower = pathname.toLowerCase();
        if (!lower.endsWith(".pdf")) {
          throw new Error("Only PDF resumes are allowed.");
        }
        // Fixed path per user so re-uploads replace; display name is set on view.
        const expectedPath = `resumes/${userId}/resume.pdf`;
        if (pathname !== expectedPath) {
          throw new Error("Invalid resume upload path.");
        }

        const token = await issueSignedToken({
          pathname,
          operations: ["put"],
          allowedContentTypes: ["application/pdf"],
          maximumSizeInBytes: MAX_RESUME_BYTES,
        });

        return {
          token,
          urlOptions: {
            allowedContentTypes: ["application/pdf"],
            maximumSizeInBytes: MAX_RESUME_BYTES,
            addRandomSuffix: false,
            allowOverwrite: true,
            tokenPayload: JSON.stringify({ userId }),
          },
        };
      },
      onUploadCompleted: async () => {
        // DB is updated when the applicant submits/saves the form with resumeUrl.
        // onUploadCompleted does not reliably fire in local dev without a tunnel.
      },
    });

    return NextResponse.json(jsonResponse);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Resume upload failed.";
    const status = message.includes("signed in") ? 401 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
