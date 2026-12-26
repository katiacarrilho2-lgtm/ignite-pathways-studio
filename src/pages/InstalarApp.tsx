import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, GraduationCap, Users, Smartphone, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import logo from "@/assets/multplick-logo.png";

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export default function InstalarApp() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [installing, setInstalling] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(display-mode: standalone)");
    const check = () => setInstalled(media.matches || !!(navigator as Navigator & { standalone?: boolean }).standalone);
    const offer = (e: Event) => { e.preventDefault(); setPrompt(e as InstallPrompt); };
    const done = () => { setInstalled(true); setPrompt(null); };
    check();
    media.addEventListener("change", check);
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("appinstalled", done);
    return () => {
      media.removeEventListener("change", check);
      window.removeEventListener("beforeinstallprompt", offer);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  const install = async () => {
    if (!prompt || installing) return;
    setInstalling(true);
    try { await prompt.prompt(); await prompt.userChoice; }
    finally { setPrompt(null); setInstalling(false); }
  };
  return (
    <main className="min-h-screen bg-secondary/30 px-4 py-10 sm:py-16">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="rounded-2xl border border-border bg-card p-6 sm:p-10 text-center space-y-5 shadow-card-soft">
          <Link to="/" className="inline-block"><img src={logo} alt="Multplick" className="h-20 w-auto mx-auto" /></Link>
          <div className="flex justify-center"><Smartphone className="size-10 text-primary" /></div>
          <h1 className="text-3xl font-bold text-primary">Multplick no seu celular</h1>
          <p className="text-muted-foreground">Abra seus cursos ou sua área de trabalho pelo ícone da Multplick. Use o mesmo login do site.</p>
          {installed ? <p role="status" className="font-semibold text-primary">Você já está no aplicativo Multplick.</p> : prompt ?
            <Button size="lg" onClick={install} disabled={installing}><Download className="size-5" /> Instalar Multplick</Button> :
            <p className="text-sm text-muted-foreground">Para adicionar o ícone, siga as instruções abaixo no navegador do seu celular.</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            <Button asChild size="lg"><Link to="/aluno"><GraduationCap className="size-5" /> Área do Aluno</Link></Button>
            <Button asChild size="lg" variant="outline"><Link to="/auth"><Users className="size-5" /> Acesso da Equipe</Link></Button>
          </div>
          <p className="text-xs text-muted-foreground flex justify-center items-center gap-2"><ShieldCheck className="size-4 shrink-0" /> Cada pessoa acessa somente as áreas liberadas para seu login.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <section className="rounded-xl border border-border bg-card p-5 space-y-3">
            <h2 className="text-lg font-bold text-primary">Android</h2>
            <ol className="list-decimal pl-5 space-y-2 text-sm text-muted-foreground"><li>Abra este endereço no Chrome.</li><li>Toque no menu de três pontos.</li><li>Escolha “Adicionar à tela inicial” ou “Instalar aplicativo” e confirme.</li></ol>
          </section>
          <section className="rounded-xl border border-border bg-card p-5 space-y-3">
            <h2 className="text-lg font-bold text-primary">iPhone / iPad</h2>
            <ol className="list-decimal pl-5 space-y-2 text-sm text-muted-foreground"><li>Abra este endereço no Safari.</li><li>Toque em Compartilhar.</li><li>Escolha “Adicionar à Tela de Início” e toque em Adicionar.</li></ol>
          </section>
        </div>
        <p className="text-center text-sm text-muted-foreground">Precisa de internet. Sem download por loja e sem criar outra conta. Se abriu por WhatsApp ou Instagram, abra primeiro no Chrome ou Safari.</p>
        <div className="text-center"><Button asChild variant="ghost"><Link to="/">Voltar ao site</Link></Button></div>
      </div>
    </main>
  );
}