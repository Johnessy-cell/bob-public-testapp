import { NextResponse } from "next/server";

type ChatMessage = {
  role: "user" | "bot";
  text: string;
};

type ChatContext = {
  totals?: {
    revenue: number;
    costs: number;
    profit: number;
    outputVat: number;
    inputVat: number;
    vatDue: number;
    taxPot: number;
  };
  receiptCount?: number;
  invoiceCount?: number;
  businessName?: string | null;
  legalForm?: string | null;
};

const fallbackAnswer =
  "Ik kan nu nog geen echte AI gebruiken, omdat de OpenAI API-key nog niet is ingesteld. Algemene lijn: stel fiscale vragen altijd voorzichtig. Bob vervangt geen boekhouder of belastingadviseur.";

function systemPrompt(context: ChatContext) {
  return `Je bent Bob, een Nederlandse boekhoud-assistent voor zzp'ers in een testapp.

Doel:
- Beantwoord boekhoudkundige en fiscale vragen in begrijpelijk Nederlands.
- Gebruik waar relevant de meegegeven app-context.
- Geef ook algemene fiscale uitleg over onderwerpen die niet in de app-data staan.
- Wees voorzichtig: je bent geen boekhouder, belastingadviseur of Belastingdienst.

Veiligheidsregels:
- Geef nooit de indruk dat je definitief fiscaal advies geeft.
- Bij twijfel zeg je wat de gebruiker moet controleren bij Belastingdienst.nl of een boekhouder.
- Vraag door als context ontbreekt, bijvoorbeeld of iets zakelijk of prive is.
- Maak duidelijk verschil tussen privekosten, zakelijke kosten, btw-aftrek en inkomstenbelasting.
- Antwoord kort, praktisch en in gewone taal.

Specifieke Nederlandse vuistregels:
- Priveboodschappen zijn niet zakelijk aftrekbaar en de btw daarop trek je niet af.
- Eten/drinken kan fiscaal genuanceerd zijn. Vraag of het gaat om prive, personeel, klanten/relaties, horeca onderweg, of voorraad/verkoop.
- Alleen kosten met een zakelijk doel horen in de administratie. Btw aftrekken kan alleen als de btw zakelijk is en aan de voorwaarden voldoet.
- Verwijs bij actuele of twijfelgevallen naar Belastingdienst.nl.

App-context:
${JSON.stringify(context, null, 2)}`;
}

export async function POST(request: Request) {
  try {
    const apiKey = process.env.OPENAI_API_KEY;
    const body = (await request.json()) as {
      question?: string;
      messages?: ChatMessage[];
      context?: ChatContext;
    };

    const question = body.question?.trim();
    if (!question) {
      return NextResponse.json({ answer: "Typ eerst je vraag aan Bob." }, { status: 400 });
    }

    if (!apiKey) {
      return NextResponse.json({ answer: fallbackAnswer });
    }

    const recentMessages = (body.messages ?? []).slice(-8).map((message) => ({
      role: message.role === "bot" ? "assistant" : "user",
      content: message.text
    }));

    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
        input: [
          {
            role: "system",
            content: systemPrompt(body.context ?? {})
          },
          ...recentMessages,
          {
            role: "user",
            content: question
          }
        ],
        temperature: 0.2,
        max_output_tokens: 600
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("OpenAI chat error", errorText);
      return NextResponse.json(
        { answer: "Bob kon de AI nu niet bereiken. Probeer het zo nog een keer." },
        { status: 502 }
      );
    }

    const data = await response.json();
    const answer =
      data.output_text ||
      data.output?.flatMap((item: { content?: { text?: string }[] }) => item.content ?? [])
        ?.map((content: { text?: string }) => content.text)
        ?.filter(Boolean)
        ?.join("\n") ||
      "Ik kon hier geen helder antwoord op maken. Probeer je vraag iets concreter te stellen.";

    return NextResponse.json({ answer });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { answer: "Er ging iets mis bij Bob. Probeer het zo nog een keer." },
      { status: 500 }
    );
  }
}
