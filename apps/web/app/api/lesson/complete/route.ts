import { NextResponse } from "next/server";
import { completeLessonAction } from "@/features/lesson/actions";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Të dhëna të pavlefshme për përfundimin e mësimit." },
        { status: 400 }
      );
    }

    const result = await completeLessonAction(
      body as { lessonId: string; answers: Record<string, unknown> }
    );
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    console.error("POST /api/lesson/complete failed:", err);
    return NextResponse.json(
      { error: "Nuk u ruajt progresi i mësimit. Provo sërish." },
      { status: 500 }
    );
  }
}
