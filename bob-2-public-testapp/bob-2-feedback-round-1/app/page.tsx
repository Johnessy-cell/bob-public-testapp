"use client";

import { useEffect, useMemo, useRef, useState, type FocusEvent } from "react";
import {
  Bot,
  Calculator,
  Edit3,
  FilePlus2,
  Home,
  Info,
  LogOut,
  PlusCircle,
  ReceiptText,
  Settings,
  Upload
} from "lucide-react";
import { calculateTotals, money } from "@/app/lib/calculations";
import { createSupabaseClient } from "@/app/lib/supabase";
import type { Invoice, Profile, Receipt } from "@/app/lib/types";

type PageId = "home" | "administratie" | "bob" | "belasting" | "instellingen" | "add";
type ReviewDraft =
  | {
      kind: "receipt";
      file: File;
      fileName: string;
      returnTo: PageId;
      date: string;
      supplier: string;
      amount: number;
      vat: number;
      category: string;
    }
  | {
      kind: "invoice";
      file: File;
      fileName: string;
      returnTo: PageId;
      customer_type: string;
      client: string;
      email: string;
      description: string;
      amount: number;
      vat_rate: number;
    };

type Breakdown = {
  title: string;
  intro: string;
  rows: { label: string; sub?: string; value: string }[];
};

const today = () => new Date().toISOString().slice(0, 10);
const cleanFileName = (name: string) => name.replace(/[^a-zA-Z0-9._-]/g, "-");
const parseEuro = (value: FormDataEntryValue | null) =>
  Number(String(value ?? "").replace(/\./g, "").replace(",", ".").replace(/[^\d.-]/g, "")) || 0;
const amountFieldProps = {
  inputMode: "decimal" as const,
  pattern: "[0-9]+([,.][0-9]{1,2})?",
  onFocus: (event: FocusEvent<HTMLInputElement>) => event.currentTarget.select()
};
const invoiceAmountExVat = (amount: number, vatRate: number, vatIncluded: boolean) =>
  vatIncluded && vatRate > 0 ? amount / (1 + vatRate / 100) : amount;

export default function BobApp() {
  const supabase = useMemo(() => createSupabaseClient(), []);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("register");
  const [auth, setAuth] = useState({ name: "", email: "", password: "", consent: false });
  const [profile, setProfile] = useState<Profile | null>(null);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [page, setPage] = useState<PageId>("home");
  const [toastText, setToastText] = useState("");
  const [review, setReview] = useState<ReviewDraft | null>(null);
  const [breakdown, setBreakdown] = useState<Breakdown | null>(null);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [vatText, setVatText] = useState("");
  const [ibText, setIbText] = useState("");
  const [chatText, setChatText] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "bot",
      text: "Hoi, ik ben Bob. Vraag bijvoorbeeld: hoeveel btw moet ik betalen, wat is mijn winst, of mag ik boodschappen voor kantoor aftrekken?"
    }
  ]);
  const receiptInput = useRef<HTMLInputElement>(null);
  const quickReceiptInput = useRef<HTMLInputElement>(null);
  const invoiceInput = useRef<HTMLInputElement>(null);

  const totals = useMemo(() => calculateTotals(receipts, invoices), [receipts, invoices]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const id = data.session?.user.id ?? null;
      setUserId(id);
      if (id) void loadData(id);
      else setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const id = session?.user.id ?? null;
      setUserId(id);
      if (id) void loadData(id);
      else {
        setProfile(null);
        setReceipts([]);
        setInvoices([]);
        setLoading(false);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, [supabase]);

  function showToast(text: string) {
    setToastText(text);
    window.setTimeout(() => setToastText(""), 2400);
  }

  async function loadData(id = userId) {
    if (!id) return;
    setLoading(true);
    const [profileResult, receiptsResult, invoicesResult] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", id).single(),
      supabase.from("receipts").select("*").order("created_at", { ascending: true }),
      supabase.from("invoices").select("*").order("created_at", { ascending: true })
    ]);

    if (profileResult.data) setProfile(profileResult.data as Profile);
    setReceipts((receiptsResult.data ?? []) as Receipt[]);
    setInvoices((invoicesResult.data ?? []) as Invoice[]);
    setLoading(false);
  }

  async function submitAuth() {
    if (!auth.email || auth.password.length < 6) {
      showToast("Vul e-mail en wachtwoord in.");
      return;
    }

    if (authMode === "register") {
      if (!auth.consent) {
        showToast("Ga akkoord met privacy en disclaimer.");
        return;
      }
      const { error } = await supabase.auth.signUp({
        email: auth.email,
        password: auth.password,
        options: { data: { full_name: auth.name } }
      });
      if (error) showToast(error.message);
      else showToast("Account gemaakt. Check je mail als bevestiging aanstaat.");
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: auth.email,
      password: auth.password
    });
    if (error) showToast(error.message);
  }

  async function signOut() {
    await supabase.auth.signOut();
    setPage("home");
  }

  function openPage(next: PageId) {
    setPage(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function startUpload(kind: "receipt" | "invoice", file: File | undefined, returnTo: PageId) {
    if (!file) return;
    const base = file.name.split(".")[0].slice(0, 24);
    if (kind === "receipt") {
      setReview({
        kind,
        file,
        fileName: file.name,
        returnTo,
        date: today(),
        supplier: base || "Onbekend",
        amount: 48.2,
        vat: 8.36,
        category: returnTo === "home" ? "Snelle scan" : "Upload"
      });
      return;
    }
    setReview({
      kind,
      file,
      fileName: file.name,
      returnTo,
      customer_type: "Zakelijke entiteit",
      client: base || "Onbekende klant",
      email: "",
      description: `Geuploade factuur: ${file.name}`,
      amount: 250,
      vat_rate: 21
    });
  }

  async function uploadFile(bucket: "receipts" | "invoices", file: File) {
    if (!userId) throw new Error("Niet ingelogd.");
    const path = `${userId}/${crypto.randomUUID()}-${cleanFileName(file.name)}`;
    const { error } = await supabase.storage.from(bucket).upload(path, file, { upsert: false });
    if (error) throw error;
    return path;
  }

  async function confirmReview() {
    if (!review || !userId) return;
    try {
      if (review.kind === "receipt") {
        const file_path = await uploadFile("receipts", review.file);
        const { error } = await supabase.from("receipts").insert({
          user_id: userId,
          date: review.date || today(),
          supplier: review.supplier || "Onbekend",
          amount: review.amount || 0,
          vat: review.vat || 0,
          category: review.category || "Overig",
          file_path,
          file_name: review.fileName,
          checked: true
        });
        if (error) throw error;
      } else {
        const file_path = await uploadFile("invoices", review.file);
        const { error } = await supabase.from("invoices").insert({
          user_id: userId,
          customer_type: review.customer_type,
          client: review.client || "Onbekende klant",
          email: review.email,
          description: review.description || "Geuploade factuur",
          amount: review.amount || 0,
          vat_rate: review.vat_rate || 21,
          status: "Openstaand",
          sent: false,
          source: "Upload",
          file_path,
          file_name: review.fileName,
          checked: true
        });
        if (error) throw error;
      }
      const target = review.returnTo;
      setReview(null);
      showToast("Gecontroleerd en opgeslagen");
      await loadData();
      openPage(target);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Opslaan mislukt.");
    }
  }

  async function addReceipt(formData: FormData) {
    if (!userId) return;
    const supplier = String(formData.get("supplier") ?? "");
    const amount = parseEuro(formData.get("amount"));
    if (!supplier || !amount) {
      showToast("Vul leverancier en bedrag in.");
      return;
    }
    const { error } = await supabase.from("receipts").insert({
      user_id: userId,
      date: String(formData.get("date") || today()),
      supplier,
      amount,
      vat: parseEuro(formData.get("vat")),
      category: String(formData.get("category") ?? "Overig"),
      checked: true
    });
    if (error) showToast(error.message);
    else {
      showToast("Bon opgeslagen");
      await loadData();
      openPage("administratie");
    }
  }

  async function addInvoice(formData: FormData) {
    if (!userId) return;
    const client = String(formData.get("client") ?? "");
    const grossOrNetAmount = parseEuro(formData.get("amount"));
    const vatRate = Number(formData.get("vat_rate") ?? 21);
    const amount = invoiceAmountExVat(grossOrNetAmount, vatRate, formData.get("vat_included") === "on");
    if (!client || !amount) {
      showToast("Vul klant en bedrag in.");
      return;
    }
    const { error } = await supabase.from("invoices").insert({
      user_id: userId,
      customer_type: String(formData.get("customer_type") ?? "Zakelijke entiteit"),
      client,
      email: String(formData.get("email") ?? ""),
      description: String(formData.get("description") || "Werkzaamheden"),
      amount,
      vat_rate: vatRate,
      status: "Concept",
      source: "Handmatig",
      checked: true
    });
    if (error) showToast(error.message);
    else {
      showToast("Factuur opgeslagen");
      await loadData();
      openPage("administratie");
    }
  }

  async function deleteReceipt(id: string) {
    const item = receipts.find((receipt) => receipt.id === id);
    const { error } = await supabase.from("receipts").delete().eq("id", id);
    if (!error && item?.file_path) await supabase.storage.from("receipts").remove([item.file_path]);
    if (error) showToast(error.message);
    else await loadData();
  }

  async function deleteInvoice(id: string) {
    const item = invoices.find((invoice) => invoice.id === id);
    const { error } = await supabase.from("invoices").delete().eq("id", id);
    if (!error && item?.file_path) await supabase.storage.from("invoices").remove([item.file_path]);
    if (error) showToast(error.message);
    else await loadData();
  }

  async function markInvoiceSent(id: string) {
    const { error } = await supabase.from("invoices").update({ status: "Openstaand", sent: true }).eq("id", id);
    if (error) showToast(error.message);
    else {
      showToast("Factuur gemarkeerd als verstuurd");
      await loadData();
    }
  }

  async function updateInvoice(formData: FormData) {
    if (!editingInvoice) return;
    const client = String(formData.get("client") ?? "");
    const grossOrNetAmount = parseEuro(formData.get("amount"));
    const vatRate = Number(formData.get("vat_rate") ?? 21);
    const amount = invoiceAmountExVat(grossOrNetAmount, vatRate, formData.get("vat_included") === "on");
    if (!client || !amount) {
      showToast("Vul klant en bedrag in.");
      return;
    }
    const { error } = await supabase.from("invoices").update({
      customer_type: String(formData.get("customer_type") ?? "Zakelijke entiteit"),
      client,
      email: String(formData.get("email") ?? ""),
      description: String(formData.get("description") || "Factuur"),
      amount,
      vat_rate: vatRate,
      status: String(formData.get("status") ?? editingInvoice.status)
    }).eq("id", editingInvoice.id);
    if (error) showToast(error.message);
    else {
      setEditingInvoice(null);
      showToast("Factuur aangepast");
      await loadData();
    }
  }

  async function saveSettings(formData: FormData) {
    if (!userId) return;
    const payload = {
      id: userId,
      email: profile?.email,
      business_name: String(formData.get("business_name") ?? ""),
      legal_form: String(formData.get("legal_form") ?? "Eenmanszaak"),
      vat_number: String(formData.get("vat_number") ?? ""),
      kvk_number: String(formData.get("kvk_number") ?? ""),
      iban: String(formData.get("iban") ?? ""),
      payment_term: Number(formData.get("payment_term") ?? 14),
      updated_at: new Date().toISOString()
    };
    const { error } = await supabase.from("profiles").upsert(payload);
    if (error) showToast(error.message);
    else {
      showToast("Instellingen opgeslagen");
      await loadData();
    }
  }

  function openBreakdown(type: "revenue" | "costs" | "profit" | "vat" | "taxpot") {
    if (type === "revenue") {
      setBreakdown({
        title: "Inkomsten specificatie",
        intro: "Deze inkomsten bestaan uit je toegevoegde facturen, exclusief btw.",
        rows: [
          ...invoices.map((item) => ({
            label: item.client,
            sub: `${item.description} - ${item.status}${item.checked ? " - gecontroleerd" : ""}`,
            value: money(Number(item.amount))
          })),
          { label: "Totaal inkomsten excl. btw", value: money(totals.revenue) }
        ]
      });
    }
    if (type === "costs") {
      setBreakdown({
        title: "Uitgaven specificatie",
        intro: "Deze uitgaven bestaan uit je toegevoegde bonnen, inclusief btw.",
        rows: [
          ...receipts.map((item) => ({
            label: item.supplier,
            sub: `${item.date} - ${item.category}${item.checked ? " - gecontroleerd" : ""}`,
            value: money(Number(item.amount))
          })),
          { label: "Totaal uitgaven incl. btw", value: money(totals.costs) }
        ]
      });
    }
    if (type === "profit") {
      setBreakdown({
        title: "Winst na belasting",
        intro: "Zo komt Bob tot je geschatte winst na grove IB/Zvw-reservering.",
        rows: [
          { label: "Inkomsten excl. btw", value: money(totals.revenue) },
          { label: "Uitgaven incl. btw", value: money(totals.costs) },
          { label: "Btw terugvragen", value: money(totals.inputVat) },
          { label: "Uitgaven excl. terug te vragen btw", value: money(totals.costs - totals.inputVat) },
          { label: "Winst voor belasting", value: money(totals.profitBeforeTax) },
          { label: "IB/Zvw reservering", value: money(totals.ibReserve) },
          { label: "Winst na belasting", value: money(totals.profitAfterTax) }
        ]
      });
    }
    if (type === "vat") {
      setBreakdown({
        title: "Btw opbouw",
        intro: "Zo berekent Bob de verwachte btw.",
        rows: [
          { label: "Btw over inkomsten", value: money(totals.outputVat) },
          { label: "Btw die je kunt terugvragen", value: money(totals.inputVat) },
          { label: "Te betalen / terug te vragen", value: money(totals.vatDue) }
        ]
      });
    }
    if (type === "taxpot") {
      setBreakdown({
        title: "Belastingpotje opbouw",
        intro: "Bob telt je btw-reservering en grove IB/Zvw-indicatie bij elkaar op.",
        rows: [
          { label: "Btw reservering", sub: "Btw over facturen min btw die je mag terugvragen.", value: money(Math.max(totals.vatDue, 0)) },
          { label: "IB/Zvw indicatie", sub: "Grove reservering van 30% over winst voor belasting.", value: money(totals.ibReserve) },
          { label: "Totaal belastingpotje", sub: "Bedrag dat je apart kunt zetten voor btw en inkomstenbelasting.", value: money(totals.taxPot) }
        ]
      });
    }
  }

  function generateVatReturn() {
    setVatText(`BTW-AANGIFTE VOORBEREIDING - Bob
Datum: ${new Date().toLocaleDateString("nl-NL")}

Controleer alle bedragen voordat je deze overneemt bij de Belastingdienst.

Rubriek 1a - Leveringen/diensten belast met hoog tarief
Inkomsten exclusief btw: ${money(totals.revenue)}
Btw over inkomsten: ${money(totals.outputVat)}

Rubriek 5b - Voorbelasting
Btw terug te vragen op zakelijke uitgaven: ${money(totals.inputVat)}

Rubriek 5g - Te betalen / terug te vragen
Te betalen btw indicatie: ${money(totals.vatDue)}

Controlepunten:
- Zijn alle facturen toegevoegd?
- Zijn alle zakelijke bonnen toegevoegd?
- Kloppen prive/zakelijke kosten?
- Controleer actuele regels op Belastingdienst.nl.`);
    showToast("BTW-overzicht gemaakt");
  }

  function generateIbReturn() {
    setIbText(`INKOMSTENBELASTING VOORBEREIDING - Bob
Datum: ${new Date().toLocaleDateString("nl-NL")}

Dit is een voorbereiding en geen officiele aangifte.

Onderneming:
Bedrijfsnaam: ${profile?.business_name || "[niet ingevuld]"}
Bedrijfsvorm: ${profile?.legal_form || "[niet ingevuld]"}
KvK: ${profile?.kvk_number || "[niet ingevuld]"}
Btw-nummer: ${profile?.vat_number || "[niet ingevuld]"}

Winst uit onderneming - concept:
Inkomsten excl. btw: ${money(totals.revenue)}
Zakelijke uitgaven incl. btw: ${money(totals.costs)}
Btw terug te vragen: ${money(totals.inputVat)}
Zakelijke uitgaven excl. terug te vragen btw: ${money(totals.costs - totals.inputVat)}
Geschatte winst voor belasting: ${money(totals.profitBeforeTax)}
Grove reservering IB/Zvw: ${money(totals.ibReserve)}
Winst na belastingreservering: ${money(totals.profitAfterTax)}

Mogelijke aftrekposten controleren:
- Zelfstandigenaftrek
- Startersaftrek
- MKB-winstvrijstelling
- Investeringsaftrek
- Reiskosten/auto

Controleer actuele regels via Belastingdienst.nl en KvK.nl.`);
    showToast("IB-overzicht gemaakt");
  }

  async function copyText(text: string) {
    if (!text) {
      showToast("Maak eerst het overzicht aan.");
      return;
    }
    await navigator.clipboard.writeText(text);
    showToast("Gekopieerd");
  }

  async function sendBob() {
    const value = chatText.trim();
    if (!value) return;
    const userMessage = { role: "user", text: value };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setChatText("");
    setChatLoading(true);

    try {
      const response = await fetch("/api/bob-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: value,
          messages,
          context: {
            businessName: profile?.business_name ?? null,
            legalForm: profile?.legal_form ?? null,
            receiptCount: receipts.length,
            invoiceCount: invoices.length,
            totals: {
              revenue: totals.revenue,
              costs: totals.costs,
              profit: totals.profit,
              outputVat: totals.outputVat,
              inputVat: totals.inputVat,
              vatDue: totals.vatDue,
              profitBeforeTax: totals.profitBeforeTax,
              profitAfterTax: totals.profitAfterTax,
              taxPot: totals.taxPot
            }
          }
        })
      });
      const data = await response.json();
      setMessages((items) => [
        ...items,
        {
          role: "bot",
          text: data.answer || "Bob kon hier nu geen antwoord op geven."
        }
      ]);
    } catch {
      setMessages((items) => [
        ...items,
        {
          role: "bot",
          text: "Bob kon de AI nu niet bereiken. Probeer het zo nog een keer."
        }
      ]);
    } finally {
      setChatLoading(false);
    }
  }

  if (loading) {
    return <div className="auth">Bob laden...</div>;
  }

  if (!userId) {
    return (
      <div className="auth">
        {toastText ? <div className="toast">{toastText}</div> : null}
        <div className="auth-card">
          <div className="auth-left">
            <div className="logo">B</div>
            <h1 className="big">Bob 2.0</h1>
            <p>Stabiele openbare testapp: bonnen, facturen, klikbare specificaties en controle na upload.</p>
            <span className="pill">Klaar voor gebruikerstest</span>
          </div>
          <div className="auth-right">
            <h2>{authMode === "register" ? "Start de test" : "Log in"}</h2>
            <p>Maak je eigen testaccount aan. Iedere gebruiker ziet alleen eigen data.</p>
            {authMode === "register" ? (
              <label>
                Naam
                <input value={auth.name} onChange={(event) => setAuth({ ...auth, name: event.target.value })} placeholder="Naam" />
              </label>
            ) : null}
            <label>
              E-mail
              <input type="email" value={auth.email} onChange={(event) => setAuth({ ...auth, email: event.target.value })} placeholder="jij@bedrijf.nl" />
            </label>
            <label>
              Wachtwoord
              <input type="password" value={auth.password} onChange={(event) => setAuth({ ...auth, password: event.target.value })} placeholder="Minimaal 6 tekens" />
            </label>
            {authMode === "register" ? (
              <label className="row" style={{ alignItems: "flex-start", fontWeight: 700 }}>
                <input style={{ width: "auto", marginTop: 3 }} type="checkbox" checked={auth.consent} onChange={(event) => setAuth({ ...auth, consent: event.target.checked })} />
                Ik ga akkoord met privacy, voorwaarden en AI-disclaimer.
              </label>
            ) : null}
            <button className="btn blue" style={{ width: "100%" }} onClick={submitAuth}>
              {authMode === "register" ? "Account maken" : "Inloggen"}
            </button>
            <button className="btn ghost" style={{ width: "100%", marginTop: 10 }} onClick={() => setAuthMode(authMode === "register" ? "login" : "register")}>
              {authMode === "register" ? "Ik heb al een account" : "Nieuw account maken"}
            </button>
            <div className="disclaimer">Bob vervangt geen boekhouder of belastingadviseur. Niet blind gebruiken voor echte aangifte.</div>
          </div>
        </div>
      </div>
    );
  }

  const businessName = profile?.business_name || "Mijn bedrijf";
  const avatar = (businessName || profile?.full_name || "B").slice(0, 2).toUpperCase();
  const openInvoices = invoices.filter((item) => item.status !== "Betaald").length;

  return (
    <>
      {toastText ? <div className="toast">{toastText}</div> : null}
      <main className="main">
        <div className="topbar">
          <div className="brand">
            <div className="logo">B</div>
            <div>
              <h1>Bob</h1>
              <span>Online Boekhouder</span>
            </div>
          </div>
          <div className="profile">
            <div className="profile-text">
              <strong>{businessName}</strong>
              <br />
              <span className="muted">{profile?.legal_form || "ZZP"}</span>
            </div>
            <div className="avatar">{avatar}</div>
            <button className="btn ghost icon-btn" title="Uitloggen" onClick={signOut}>
              <LogOut size={18} />
            </button>
          </div>
        </div>

        {page === "home" ? (
          <section className="section">
            <h2>Home</h2>
            <p>Klik op een bedrag voor de specificatie of gebruik de snelle acties om direct toe te voegen.</p>
            <div className="grid">
              <Metric label="Inkomsten" value={money(totals.revenue)} pill="Klik voor specificatie" tone="green" onClick={() => openBreakdown("revenue")} />
              <Metric label="Uitgaven" value={money(totals.costs)} pill="Klik voor specificatie" tone="orange" onClick={() => openBreakdown("costs")} />
              <Metric label="Winst na belasting" value={money(totals.profitAfterTax)} pill="Bekijk berekening" tone="blue" onClick={() => openBreakdown("profit")} />
              <Metric label="Belastingpotje" value={money(totals.taxPot)} pill="Bekijk opbouw" tone="purple" onClick={() => openBreakdown("taxpot")} />
            </div>
            <div className="quick-actions">
              <button className="btn ghost" onClick={() => openPage("add")}><PlusCircle size={17} /> Factuur toevoegen</button>
              <button className="btn ghost" onClick={() => openPage("add")}><PlusCircle size={17} /> Bon toevoegen</button>
              <button className="btn ghost" onClick={() => openPage("belasting")}><Calculator size={17} /> Belasting bekijken</button>
            </div>
            <br />
            <div className="grid two">
              <div className="card hero-card">
                <h3>Bon snel scannen</h3>
                <p>Na upload laat Bob eerst zien wat hij heeft herkend. Daarna kun je controleren en opslaan.</p>
                <div className="row">
                  <button className="btn blue" onClick={() => quickReceiptInput.current?.click()}>
                    <Upload size={17} /> Scan/upload bon
                  </button>
                  <button className="btn secondary" onClick={() => openPage("add")}>
                    Zelf invullen
                  </button>
                </div>
                <input ref={quickReceiptInput} type="file" accept="image/*,.pdf" hidden onChange={(event) => startUpload("receipt", event.target.files?.[0], "home")} />
              </div>
              <div className="card">
                <h3>BTW & acties</h3>
                <div className="receipt clickable" onClick={() => openBreakdown("vat")}>
                  <span>
                    Te betalen btw
                    <br />
                    <small>Klik om opbouw te zien</small>
                  </span>
                  <strong>{money(totals.vatDue)}</strong>
                </div>
                <div className="receipt">
                  <span>IB/Zvw indicatie</span>
                  <strong>{money(totals.ibReserve)}</strong>
                </div>
                <div className="receipt">
                  <span>Openstaande facturen</span>
                  <strong>{openInvoices}</strong>
                </div>
              </div>
            </div>
            <br />
            <div className="grid two">
              <ListCard title="Laatste kosten" empty="Nog geen kosten toegevoegd." items={receipts.slice(-4).reverse().map((item) => ({ label: item.supplier, sub: `${item.category}${item.checked ? " - gecontroleerd" : ""}`, value: money(Number(item.amount)) }))} />
              <ListCard title="Laatste inkomsten" empty="Nog geen inkomsten toegevoegd." items={invoices.slice(-4).reverse().map((item) => ({ label: item.client, sub: `${item.status}${item.checked ? " - gecontroleerd" : ""}`, value: money(Number(item.amount) * (1 + Number(item.vat_rate) / 100)) }))} />
            </div>
          </section>
        ) : null}

        {page === "administratie" ? (
          <section className="section">
            <h2>Boekhouding</h2>
            <p>Bonnen en facturen. Uploads kun je altijd eerst controleren.</p>
            <div className="grid two">
              <div className="card">
                <h3>Bon toevoegen</h3>
                <p>Scan/upload een bon of vul hem handmatig in.</p>
                <div className="row">
                  <button className="btn blue" onClick={() => receiptInput.current?.click()}>
                    <Upload size={17} /> Scan/upload bon
                  </button>
                  <button className="btn ghost" onClick={() => openPage("add")}>
                    Zelf invullen
                  </button>
                </div>
                <input ref={receiptInput} type="file" accept="image/*,.pdf" hidden onChange={(event) => startUpload("receipt", event.target.files?.[0], "administratie")} />
              </div>
              <div className="card">
                <h3>Factuur toevoegen</h3>
                <p>Maak een factuur of upload een bestaande factuur.</p>
                <div className="row">
                  <button className="btn blue" onClick={() => openPage("add")}>
                    <FilePlus2 size={17} /> Factuur maken
                  </button>
                  <button className="btn ghost" onClick={() => invoiceInput.current?.click()}>
                    Factuur uploaden
                  </button>
                </div>
                <input ref={invoiceInput} type="file" accept="image/*,.pdf,.doc,.docx" hidden onChange={(event) => startUpload("invoice", event.target.files?.[0], "administratie")} />
              </div>
            </div>
            <br />
            <div className="grid two">
              <div className="card">
                <h3>Bonnen / kosten</h3>
                {receipts.length ? receipts.map((item) => (
                  <div className="receipt" key={item.id}>
                    <span>
                      {item.date} - {item.supplier}
                      <br />
                      <small>{item.category}{item.checked ? " - gecontroleerd" : ""}</small>
                    </span>
                    <span>
                      <strong>{money(Number(item.amount))}</strong>
                      <br />
                      <button className="btn small ghost" onClick={() => deleteReceipt(item.id)}>wis</button>
                    </span>
                  </div>
                )) : <p>Nog geen bonnen.</p>}
              </div>
              <div className="card">
                <h3>Facturen / inkomsten</h3>
                {invoices.length ? invoices.map((item) => (
                  <div className="receipt" key={item.id}>
                    <span>
                      {item.client}
                      <br />
                      <small>{item.customer_type} - {item.status}{item.sent ? " - verstuurd" : ""}{item.checked ? " - gecontroleerd" : ""}</small>
                    </span>
                    <span>
                      <strong>{money(Number(item.amount) * (1 + Number(item.vat_rate) / 100))}</strong>
                      <br />
                      <button className="btn small ghost" onClick={() => setEditingInvoice(item)}><Edit3 size={12} /> pas aan</button>{" "}
                      <button className="btn small ghost" onClick={() => markInvoiceSent(item.id)}>verstuur</button>{" "}
                      <button className="btn small ghost" onClick={() => deleteInvoice(item.id)}>wis</button>
                    </span>
                  </div>
                )) : <p>Nog geen facturen.</p>}
              </div>
            </div>
          </section>
        ) : null}

        {page === "bob" ? (
          <section className="section">
            <h2>Bob</h2>
            <p>Stel vragen over je eigen cijfers of algemene fiscale situaties. Controleer fiscale antwoorden altijd.</p>
            <div className="grid two">
              <div className="card">
                <h3>Vraag het aan Bob</h3>
                <div className="chatbox">
                  <div className="messages">
                    {messages.map((message, index) => <div className={`msg ${message.role}`} key={`${message.role}-${index}`}>{message.text}</div>)}
                    {chatLoading ? <div className="msg bot">Bob denkt even mee...</div> : null}
                  </div>
                  <div className="chatinput">
                    <input value={chatText} onChange={(event) => setChatText(event.target.value)} onKeyDown={(event) => event.key === "Enter" ? sendBob() : undefined} placeholder="Typ je vraag..." />
                    <button className="btn" onClick={sendBob} disabled={chatLoading}>{chatLoading ? "..." : "Verstuur"}</button>
                  </div>
                </div>
              </div>
              <div>
                <div className="card">
                  <h3>Bob gebruikt</h3>
                  <div className="receipt"><span>Bonnen</span><strong>{receipts.length}</strong></div>
                  <div className="receipt"><span>Facturen</span><strong>{invoices.length}</strong></div>
                  <div className="receipt"><span>Belastingpotje</span><strong>{money(totals.taxPot)}</strong></div>
                </div>
                <br />
                <div className="card">
                  <h3>Bronnen</h3>
                  <div className="receipt"><span>Belastingdienst</span><a href="https://www.belastingdienst.nl" target="_blank">open</a></div>
                  <div className="receipt"><span>KvK</span><a href="https://www.kvk.nl" target="_blank">open</a></div>
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {page === "belasting" ? (
          <section className="section">
            <h2>Belasting</h2>
            <p>Klaarzetten, kopieren en controleren.</p>
            <div className="grid three">
              <Metric label="Btw over inkomsten" value={money(totals.outputVat)} onClick={() => openBreakdown("vat")} />
              <Metric label="Btw terugvragen" value={money(totals.inputVat)} onClick={() => openBreakdown("vat")} />
              <Metric label="Te betalen btw" value={money(totals.vatDue)} onClick={() => openBreakdown("vat")} />
            </div>
            <br />
            <div className="grid two">
              <div className="card">
                <h3>BTW-aangifte voorbereiden</h3>
                <div className="receipt"><span>1a Inkomsten hoog tarief</span><strong>{money(totals.revenue)}</strong></div>
                <div className="receipt"><span>Btw over inkomsten</span><strong>{money(totals.outputVat)}</strong></div>
                <div className="receipt"><span>5b Voorbelasting</span><strong>{money(totals.inputVat)}</strong></div>
                <div className="receipt"><span>5g Te betalen/terug</span><strong>{money(totals.vatDue)}</strong></div>
                <br />
                <button className="btn blue" onClick={generateVatReturn}>Maak BTW-overzicht</button>
              </div>
              <div className="card">
                <h3>IB voorbereiden</h3>
                <div className="receipt"><span>Inkomsten</span><strong>{money(totals.revenue)}</strong></div>
                <div className="receipt"><span>Uitgaven</span><strong>{money(totals.costs)}</strong></div>
                <div className="receipt"><span>Winst voor belasting</span><strong>{money(totals.profitBeforeTax)}</strong></div>
                <div className="receipt"><span>Winst na belasting</span><strong>{money(totals.profitAfterTax)}</strong></div>
                <div className="receipt"><span>Reservering</span><strong>{money(totals.ibReserve)}</strong></div>
                <br />
                <button className="btn blue" onClick={generateIbReturn}>Maak IB-overzicht</button>
              </div>
            </div>
            <br />
            <div className="grid two">
              <div className="card">
                <h3>Kopieerblok BTW</h3>
                <textarea className="copyarea" readOnly value={vatText} placeholder="Klik op 'Maak BTW-overzicht'..." />
                <br /><br />
                <button className="btn ghost" onClick={() => copyText(vatText)}>Kopieer BTW</button>
              </div>
              <div className="card">
                <h3>Kopieerblok IB</h3>
                <textarea className="copyarea" readOnly value={ibText} placeholder="Klik op 'Maak IB-overzicht'..." />
                <br /><br />
                <button className="btn ghost" onClick={() => copyText(ibText)}>Kopieer IB</button>
              </div>
            </div>
            <div className="disclaimer">Bob helpt met voorbereiden, maar dient geen aangiftes in en vervangt geen boekhouder of belastingadviseur.</div>
          </section>
        ) : null}

        {page === "instellingen" ? (
          <section className="section">
            <h2>Instellingen</h2>
            <p>Noodzakelijke bedrijfsgegevens.</p>
            <div className="grid two">
              <form className="card" action={saveSettings}>
                <h3>Bedrijfsgegevens</h3>
                <div className="form">
                  <label>Bedrijfsnaam<input name="business_name" defaultValue={profile?.business_name ?? ""} placeholder="Studio Jansen" /></label>
                  <label>Bedrijfsvorm<select name="legal_form" defaultValue={profile?.legal_form ?? "Eenmanszaak"}><option>Eenmanszaak</option><option>VOF</option><option>BV</option></select></label>
                  <label>Btw-nummer<input name="vat_number" defaultValue={profile?.vat_number ?? ""} placeholder="NL123456789B01" /></label>
                  <label>KvK-nummer<input name="kvk_number" defaultValue={profile?.kvk_number ?? ""} placeholder="12345678" /></label>
                  <label>IBAN<input name="iban" defaultValue={profile?.iban ?? ""} placeholder="NL00 BANK 0123 4567 89" /></label>
                  <label>Betaaltermijn<select name="payment_term" defaultValue={profile?.payment_term ?? 14}><option value="14">14 dagen</option><option value="30">30 dagen</option></select></label>
                </div>
                <button className="btn blue">Opslaan</button>
              </form>
              <div className="card">
                <h3>Testapp</h3>
                <p>Data staat in Supabase en is afgeschermd per account met Row Level Security.</p>
                <div className="receipt"><span>Opslag</span><span className="pill green">Supabase</span></div>
                <div className="receipt"><span>Geschikt voor echte aangifte</span><span className="pill orange">Controle nodig</span></div>
                <div className="disclaimer">Bob vervangt geen boekhouder of belastingadviseur.</div>
              </div>
            </div>
          </section>
        ) : null}

        {page === "add" ? (
          <section className="section">
            <h2>Toevoegen</h2>
            <p>Handmatig een bon of factuur toevoegen.</p>
            <div className="grid two">
              <form className="card" action={addReceipt}>
                <h3>Bon</h3>
                <label>Datum<input name="date" type="date" defaultValue={today()} /></label>
                <label>Leverancier<input name="supplier" placeholder="Coolblue" /></label>
                <label>Bedrag incl. btw<input name="amount" {...amountFieldProps} placeholder="123,84" /></label>
                <label>Btw-bedrag<input name="vat" {...amountFieldProps} placeholder="21,50" /></label>
                <label>Categorie<select name="category"><option>Software</option><option>Bedrijfsmiddelen</option><option>Reiskosten</option><option>Marketing</option><option>Overig</option></select></label>
                <button className="btn blue">Bon opslaan</button>
              </form>
              <form className="card" action={addInvoice}>
                <h3>Factuur</h3>
                <label>Type klant<select name="customer_type"><option>Particulier</option><option>Zakelijke entiteit</option></select></label>
                <label>Klant<input name="client" placeholder="Klantnaam" /></label>
                <label>E-mail<input name="email" type="email" placeholder="klant@bedrijf.nl" /></label>
                <label>Factuurnaam / omschrijving<input name="description" placeholder="Website juli" /></label>
                <label>Bedrag<input name="amount" {...amountFieldProps} placeholder="123,84" /></label>
                <label>Btw %<select name="vat_rate"><option value="21">21%</option><option value="9">9%</option><option value="0">0%</option></select></label>
                <label className="checkline"><input name="vat_included" type="checkbox" /> BTW is al verwerkt in dit bedrag</label>
                <button className="btn blue">Factuur opslaan</button>
              </form>
            </div>
          </section>
        ) : null}
      </main>

      <nav className="bottom-nav">
        <NavButton active={page === "home"} label="Home" icon={<Home size={20} />} onClick={() => openPage("home")} />
        <NavButton active={page === "administratie"} label="Boekhouding" icon={<ReceiptText size={20} />} onClick={() => openPage("administratie")} />
        <NavButton active={page === "bob"} label="Bob" icon={<Bot size={20} />} onClick={() => openPage("bob")} />
        <NavButton active={page === "belasting"} label="Belasting" icon={<Calculator size={20} />} onClick={() => openPage("belasting")} />
        <NavButton active={page === "instellingen"} label="Instellingen" icon={<Settings size={20} />} onClick={() => openPage("instellingen")} />
      </nav>

      {editingInvoice ? (
        <InvoiceEditModal
          invoice={editingInvoice}
          onCancel={() => setEditingInvoice(null)}
          onSubmit={updateInvoice}
        />
      ) : null}
      {review ? <ReviewModal review={review} setReview={setReview} onCancel={() => setReview(null)} onConfirm={confirmReview} /> : null}
      {breakdown ? <BreakdownModal breakdown={breakdown} onClose={() => setBreakdown(null)} /> : null}
    </>
  );
}

function Metric({ label, value, pill, tone, onClick }: { label: string; value: string; pill?: string; tone?: string; onClick: () => void }) {
  return (
    <button className="card metric" onClick={onClick}>
      <small>{label}</small>
      <strong>{value}</strong>
      {pill ? <span className={`pill ${tone ?? ""}`}>{pill}</span> : null}
    </button>
  );
}

function ListCard({ title, empty, items }: { title: string; empty: string; items: { label: string; sub?: string; value: string }[] }) {
  return (
    <div className="card">
      <h3>{title}</h3>
      {items.length ? items.map((item, index) => (
        <div className="receipt" key={`${item.label}-${index}`}>
          <span>{item.label}<br /><small>{item.sub}</small></span>
          <strong>{item.value}</strong>
        </div>
      )) : <p>{empty}</p>}
    </div>
  );
}

function NavButton({ active, label, icon, onClick }: { active: boolean; label: string; icon: React.ReactNode; onClick: () => void }) {
  return (
    <button className={active ? "active" : ""} onClick={onClick}>
      {icon}
      <span>{label}</span>
    </button>
  );
}

function InvoiceEditModal({
  invoice,
  onCancel,
  onSubmit
}: {
  invoice: Invoice;
  onCancel: () => void;
  onSubmit: (formData: FormData) => void | Promise<void>;
}) {
  return (
    <div className="modal-bg">
      <form className="modal" action={onSubmit}>
        <h3>Factuur aanpassen</h3>
        <p>Pas de gegevens aan. Als je bedrag inclusief btw invult, rekent Bob dit terug naar exclusief btw.</p>
        <div className="form">
          <label>Type klant<select name="customer_type" defaultValue={invoice.customer_type}><option>Particulier</option><option>Zakelijke entiteit</option></select></label>
          <label>Klant<input name="client" defaultValue={invoice.client} /></label>
          <label>E-mail<input name="email" type="email" defaultValue={invoice.email ?? ""} placeholder="klant@bedrijf.nl" /></label>
          <label>Factuurnaam / omschrijving<input name="description" defaultValue={invoice.description} placeholder="Website juli" /></label>
          <label>Bedrag<input name="amount" defaultValue={String(Number(invoice.amount).toFixed(2)).replace(".", ",")} {...amountFieldProps} /></label>
          <label>Btw %<select name="vat_rate" defaultValue={invoice.vat_rate}><option value="21">21%</option><option value="9">9%</option><option value="0">0%</option></select></label>
          <label>Status<select name="status" defaultValue={invoice.status}><option>Concept</option><option>Openstaand</option><option>Betaald</option></select></label>
          <label className="checkline"><input name="vat_included" type="checkbox" /> BTW is al verwerkt in dit bedrag</label>
        </div>
        <div className="row">
          <button type="button" className="btn ghost" onClick={onCancel}>Annuleren</button>
          <button className="btn blue">Opslaan</button>
        </div>
      </form>
    </div>
  );
}

function ReviewModal({
  review,
  setReview,
  onCancel,
  onConfirm
}: {
  review: ReviewDraft;
  setReview: (review: ReviewDraft) => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="modal-bg">
      <div className="modal">
        <h3>{review.kind === "receipt" ? "Controleer je bon" : "Controleer je factuur"}</h3>
        <p>{review.kind === "receipt" ? "Bob heeft deze gegevens uit je bon gehaald. Pas aan wat niet klopt en sla daarna op." : "Bob heeft deze gegevens uit je factuur gehaald. Pas aan wat niet klopt en sla daarna op."}</p>
        <div className="review-row"><strong>Bestand</strong><span>{review.fileName}</span></div>
        {review.kind === "receipt" ? (
          <>
            <div className="review-row"><strong>Datum</strong><input type="date" value={review.date} onChange={(event) => setReview({ ...review, date: event.target.value })} /></div>
            <div className="review-row"><strong>Leverancier</strong><input value={review.supplier} onChange={(event) => setReview({ ...review, supplier: event.target.value })} /></div>
            <div className="review-row"><strong>Bedrag incl. btw</strong><input type="number" step="0.01" value={review.amount} onChange={(event) => setReview({ ...review, amount: Number(event.target.value) })} /></div>
            <div className="review-row"><strong>Btw-bedrag</strong><input type="number" step="0.01" value={review.vat} onChange={(event) => setReview({ ...review, vat: Number(event.target.value) })} /></div>
            <div className="review-row"><strong>Categorie</strong><select value={review.category} onChange={(event) => setReview({ ...review, category: event.target.value })}><option>Snelle scan</option><option>Upload</option><option>Software</option><option>Bedrijfsmiddelen</option><option>Reiskosten</option><option>Marketing</option><option>Overig</option></select></div>
            <div className="mini-note">Na opslaan telt deze bon mee bij Uitgaven, Btw terugvragen en Winst.</div>
          </>
        ) : (
          <>
            <div className="review-row"><strong>Type klant</strong><select value={review.customer_type} onChange={(event) => setReview({ ...review, customer_type: event.target.value })}><option>Particulier</option><option>Zakelijke entiteit</option></select></div>
            <div className="review-row"><strong>Klant</strong><input value={review.client} onChange={(event) => setReview({ ...review, client: event.target.value })} /></div>
            <div className="review-row"><strong>E-mail</strong><input type="email" value={review.email} onChange={(event) => setReview({ ...review, email: event.target.value })} placeholder="klant@bedrijf.nl" /></div>
            <div className="review-row"><strong>Omschrijving</strong><input value={review.description} onChange={(event) => setReview({ ...review, description: event.target.value })} /></div>
            <div className="review-row"><strong>Bedrag excl. btw</strong><input type="number" step="0.01" value={review.amount} onChange={(event) => setReview({ ...review, amount: Number(event.target.value) })} /></div>
            <div className="review-row"><strong>Btw %</strong><select value={review.vat_rate} onChange={(event) => setReview({ ...review, vat_rate: Number(event.target.value) })}><option value="21">21%</option><option value="9">9%</option><option value="0">0%</option></select></div>
            <div className="mini-note">Na opslaan telt deze factuur mee bij Inkomsten, Btw over inkomsten en Winst.</div>
          </>
        )}
        <div className="disclaimer">Prototype: deze herkenning is voorbeelddata. In een echte app leest Bob dit met OCR/AI uit het bestand.</div>
        <div className="row">
          <button className="btn ghost" onClick={onCancel}>Annuleren</button>
          <button className="btn blue" onClick={onConfirm}>Klopt, opslaan</button>
        </div>
      </div>
    </div>
  );
}

function BreakdownModal({ breakdown, onClose }: { breakdown: Breakdown; onClose: () => void }) {
  return (
    <div className="modal-bg">
      <div className="modal">
        <h3>{breakdown.title}</h3>
        <p>{breakdown.intro}</p>
        {breakdown.rows.length ? breakdown.rows.map((row, index) => (
          <div className="receipt" key={`${row.label}-${index}`}>
            <span>
              <span className="inline-info">{row.sub ? <Info size={14} /> : null}{row.label}</span>
              {row.sub ? <><br /><small>{row.sub}</small></> : null}
            </span>
            <strong>{row.value}</strong>
          </div>
        )) : <p>Nog geen data toegevoegd.</p>}
        <div className="row">
          <button className="btn blue" onClick={onClose}>Sluiten</button>
        </div>
      </div>
    </div>
  );
}
