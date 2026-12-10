"use client";

import { ArvoLogo } from "../brand/ArvoLogo";
import { links, nav } from "./content";

export function Nav() {
  return (
    <header className="ah-nav">
      <a href="#topo" className="ah-nav__logo" aria-label="ARVO, início">
        <ArvoLogo height={22} color="var(--arvo-ink)" />
      </a>
      <nav className="ah-nav__links" aria-label="Principal">
        {nav.map((n) => (
          <a key={n.href} href={n.href}>
            {n.label}
          </a>
        ))}
      </nav>
      <div className="ah-nav__actions">
        <a className="ah-nav__login" href={links.entrar}>
          Entrar
        </a>
        <a className="ah-btn ah-btn--primary ah-btn--sm" href={links.cadastro}>
          Descobrir meu plano
        </a>
      </div>
    </header>
  );
}
