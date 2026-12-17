import { Link, NavLink, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { Menu, X, GraduationCap } from "lucide-react";
import defaultLogo from "@/assets/multplick-logo.png";
import { useSiteIdentity } from "./SiteTheme";
import { Button } from "@/components/ui/button";

const links = [
  { to: "/", label: "Início" },
  { to: "/refrigeracao", label: "❄️ Refrigeração" },
  { to: "/sobre", label: "Sobre" },
  { to: "/cursos", label: "Cursos" },
  { to: "/loja", label: "Loja" },
  { to: "/curso-regular", label: "Técnico Regular" },
  { to: "/unicorp", label: "Unicorp" },
  { to: "/teste-vocacional", label: "Teste Vocacional" },
  { to: "/gerador-curriculo", label: "Currículo Grátis" },
  { to: "/curso-por-competencia", label: "Técnico por Competência" },
  { to: "/empresas", label: "Empresas" },
  { to: "/in-company", label: "In Company" },
  { to: "/licenciado", label: "Seja Licenciado" },
  { to: "/blog", label: "Blog" },
  { to: "/contato", label: "Contato" },
];

export const Navbar = () => {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();
  const areaHref = "/aluno";
  const logo = useSiteIdentity().logo_url || defaultLogo;


  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-smooth ${
        scrolled || open ? "bg-background/95 backdrop-blur shadow-card-soft" : "bg-transparent"
      }`}
    >
      <div className="container flex items-center justify-between h-20">
        <Link to="/" className="flex items-center gap-2 shrink-0">
          <img
            src={logo}
            alt="Multplick Formação Profissional"
            className="h-14 md:h-16 w-auto transition-smooth drop-shadow-sm"
          />
        </Link>
        <nav className="hidden xl:flex flex-1 min-w-0 flex-wrap items-center justify-center gap-x-5 gap-y-1 px-4">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.to === "/"}
              className={({ isActive }) =>
                `text-sm font-medium whitespace-nowrap transition-smooth hover:text-primary-glow ${
                  isActive ? "text-primary" : scrolled ? "text-foreground" : "text-foreground"
                }`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2 shrink-0">
          <Button asChild size="sm" className="font-semibold shadow-card-soft">
            <Link to={areaHref}>
              <GraduationCap className="size-4" /> Área do Aluno
            </Link>
          </Button>
          <Button asChild variant="hero" size="sm" className="hidden xl:inline-flex">
            <Link to="/empresas">Convênio Empresarial</Link>
          </Button>
          <button className="xl:hidden p-2" onClick={() => setOpen(!open)} aria-label="Menu">
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {open && (
        <div className="xl:hidden border-t bg-background">
          <div className="container py-4 flex flex-col gap-3 max-h-[calc(100dvh-5rem)] overflow-y-auto">
            <Button asChild size="lg" className="font-semibold shrink-0">
              <Link to={areaHref}>
                <GraduationCap className="size-4" /> Área do Aluno
              </Link>
            </Button>
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.to === "/"} className="py-2 text-foreground font-medium">
                {l.label}
              </NavLink>
            ))}
            <Button asChild variant="hero" className="mt-2 shrink-0">
              <Link to="/empresas">Convênio Empresarial</Link>
            </Button>
          </div>
        </div>
      )}
    </header>
  );
};