export type PortfolioLine = "Geral Normal" | "Geral Light" | "IQ Normal" | "IQ Light";
export type InvestorProfile = "Conservador" | "Moderado" | "Arrojado";

export interface MockAsset {
    asset: string;
    class: string;
    manager: string;
    weight: number;
    eligibility?: string;
}

export interface MockLevel {
    name: string;
    position: number;
    headline: string;
    description: string;
    assets: MockAsset[];
}

export const TIER_ORDER = [
  "Light",
  "Normal"
];
export const TIER_LABEL: Record<string, string> = {
  "Light": "Light (até R$ 100k)",
  "Normal": "Normal (acima de R$ 100k)"
};
export const TIER_DEFAULT_VALUE: Record<string, number> = {
  "Light": 30000,
  "Normal": 100000
};
export const ITYPE_ORDER = [
  "Geral",
  "IQ"
];
export const ITYPE_LABEL: Record<string, string> = {
  "Geral": "Geral",
  "IQ": "Qualificado (IQ)"
};
export const PERFIL_ORDER = [
  "Reserva",
  "90% Conservador",
  "Abrigo",
  "Abrigo-Ritmo",
  "Ritmo",
  "Ritmo-Visão",
  "Visão",
  "Visão-Oceano",
  "Oceano"
];

export const ASSET_METRICS: Record<string, { expectedReturn: number, volatility: number }> = {
  "CDI": {
    "expectedReturn": 13.04,
    "volatility": 0.47
  },
  "IPCA": {
    "expectedReturn": 4.62,
    "volatility": 0.99
  },
  "SELIC": {
    "expectedReturn": 13.04,
    "volatility": 0.46
  },
  "IBOV": {
    "expectedReturn": 13.2,
    "volatility": 16.79
  },
  "Dolar": {
    "expectedReturn": 1.59,
    "volatility": 10.25
  },
  "Tesouro Selic / Fundo Simples": {
    "expectedReturn": 13.02,
    "volatility": 0.47
  },
  "ARX Fuji": {
    "expectedReturn": 13.81,
    "volatility": 0.43
  },
  "VALORA GUARDIAN ADVISORY FIDC – RL": {
    "expectedReturn": 14.36,
    "volatility": 0.86
  },
  "Valora Guardian Advisory Fidc": {
    "expectedReturn": 14.36,
    "volatility": 0.86
  },
  "Sparta Deb Inc FIC Incentivados": {
    "expectedReturn": 13.14,
    "volatility": 2.63
  },
  "JGP Corporate": {
    "expectedReturn": 13.63,
    "volatility": 1.03
  },
  "SPX Seahawk Credito Privado": {
    "expectedReturn": 13.16,
    "volatility": 1.31
  },
  "Kinea Oportunidade FIM": {
    "expectedReturn": 14.16,
    "volatility": 0.75
  },
  "BNP Paribas Rubi": {
    "expectedReturn": 13.71,
    "volatility": 0.56
  },
  "MAPFRE RF FIF": {
    "expectedReturn": 13.26,
    "volatility": 0.7
  },
  "Augme 30 CIC": {
    "expectedReturn": 12.85,
    "volatility": 1.51
  },
  "Augme 180 FIF": {
    "expectedReturn": 13.05,
    "volatility": 1.69
  },
  "Capitania Premium 45": {
    "expectedReturn": 7.78,
    "volatility": 2.69
  },
  "Capitania Radar 90": {
    "expectedReturn": 6,
    "volatility": 3.89
  },
  "Capitania Yield 120": {
    "expectedReturn": 15.69,
    "volatility": 0.43
  },
  "Ibiuna Credit": {
    "expectedReturn": 12.72,
    "volatility": 1.13
  },
  "JGP Select Premium": {
    "expectedReturn": 13.92,
    "volatility": 2.1
  },
  "Genoa Capital Radar": {
    "expectedReturn": 13.48,
    "volatility": 3.61
  },
  "Legacy Compound": {
    "expectedReturn": 11.28,
    "volatility": 2.97
  },
  "Bahia AM DI": {
    "expectedReturn": 12.9,
    "volatility": 0.47
  },
  "ARX Hedge Infra": {
    "expectedReturn": 14.14,
    "volatility": 3.6
  },
  "Kinea Deb Incentivadas": {
    "expectedReturn": 11.35,
    "volatility": 2.25
  },
  "Itau Deb Incentivadas": {
    "expectedReturn": 7.33,
    "volatility": 4.58
  },
  "Trend Pre Fixado": {
    "expectedReturn": 11.67,
    "volatility": 3.64
  },
  "JGP Ecossistema": {
    "expectedReturn": 20.94,
    "volatility": 6.17
  },
  "Gavea Macro": {
    "expectedReturn": 7.43,
    "volatility": 4.73
  },
  "Gavea Macro Plus": {
    "expectedReturn": 5.47,
    "volatility": 6.95
  },
  "Ibiuna Hedge ST": {
    "expectedReturn": 10.18,
    "volatility": 8.63
  },
  "Kapitalo Kappa": {
    "expectedReturn": 10.92,
    "volatility": 6.98
  },
  "Kapitalo Zeta": {
    "expectedReturn": 9.28,
    "volatility": 12
  },
  "Kinea Atlas": {
    "expectedReturn": 11.6,
    "volatility": 5.4
  },
  "Kinea Oportunidade FIF": {
    "expectedReturn": 14.25,
    "volatility": 0.72
  },
  "Mar Absoluto": {
    "expectedReturn": -2.08,
    "volatility": 15.02
  },
  "SPX Nimitz": {
    "expectedReturn": 9.18,
    "volatility": 5.53
  },
  "SPX Raptor": {
    "expectedReturn": 5.87,
    "volatility": 11.03
  },
  "Verde AM X60": {
    "expectedReturn": 12.39,
    "volatility": 4.81
  },
  "Vista Multiestrategia": {
    "expectedReturn": -11.98,
    "volatility": 27.2
  },
  "Vista Hedge": {
    "expectedReturn": 0.55,
    "volatility": 13.07
  },
  "Dahlia Total Return": {
    "expectedReturn": 10.66,
    "volatility": 9.94
  },
  "Encore Long Bias": {
    "expectedReturn": 2.52,
    "volatility": 26.18
  },
  "Truxt Long Bias": {
    "expectedReturn": 17.93,
    "volatility": 20.13
  },
  "Atmos Acoes": {
    "expectedReturn": 11.04,
    "volatility": 19.3
  },
  "Bogari Value": {
    "expectedReturn": 5.59,
    "volatility": 23.66
  },
  "Bogari Value Q FIC FIF Acoes RL": {
    "expectedReturn": 6.6,
    "volatility": 23.75
  },
  "Brasil Capital Institucional 30 FIC FIF Acoes RL": {
    "expectedReturn": 5.46,
    "volatility": 21.43
  },
  "Dynamo Cougar": {
    "expectedReturn": 15.56,
    "volatility": 20.23
  },
  "Hix Capital FIC FIA": {
    "expectedReturn": 13.01,
    "volatility": 19.44
  },
  "Hix Capital HS FIA": {
    "expectedReturn": 20.71,
    "volatility": 22.35
  },
  "Forpus Acoes FIC FIF Acoes RL": {
    "expectedReturn": -3.57,
    "volatility": 19.79
  },
  "Real Investor FIC FIF Acoes RL": {
    "expectedReturn": 15.43,
    "volatility": 17.88
  },
  "IP Participacoes FIC FIF Acoes RL": {
    "expectedReturn": 15.75,
    "volatility": 12.85
  },
  "Alaska Black FIF Cotas FIA": {
    "expectedReturn": 1.18,
    "volatility": 46.2
  },
  "SPX Falcon": {
    "expectedReturn": 28.94,
    "volatility": 11.52
  },
  "Wellington Ventura Advisory": {
    "expectedReturn": 20,
    "volatility": 12.09
  },
  "WELLINGTON VENTURA ADVISORY": {
    "expectedReturn": 20,
    "volatility": 12.09
  },
  "SPX Patriot FIF CIC Ações RL": {
    "expectedReturn": 23.78,
    "volatility": 17.42
  },
  "IVVB11": {
    "expectedReturn": 20.09,
    "volatility": 13.06
  },
  "NASD11": {
    "expectedReturn": 27.71,
    "volatility": 18
  },
  "WRLD11": {
    "expectedReturn": 17.84,
    "volatility": 12
  },
  "CDBI11": {
    "expectedReturn": 13.01,
    "volatility": 0.46
  },
  "DIVO11": {
    "expectedReturn": 15.57,
    "volatility": 14.94
  },
  "Legacy V10": {
    "expectedReturn": 13.04,
    "volatility": 0.47
  },
  "Velt Partners FIF Cotas FIA": {
    "expectedReturn": 13.2,
    "volatility": 16.79
  }
};

export interface RecommendedPortfolio {
  id: string;
  tier: string;
  tier_label: string;
  itype: string;
  perfil: string;
  strategy?: string;
  weights: Record<string, number>;
}

export const RECOMMENDED_PORTFOLIOS: RecommendedPortfolio[] = [
  {
    "id": "Light | Geral - Reserva",
    "tier": "Light",
    "tier_label": "Light (até R$ 100k)",
    "itype": "Geral",
    "perfil": "Reserva",
    "strategy": "Máximo Histórico",
    "weights": {
      "Tesouro Selic / Fundo Simples": 1
    }
  },
  {
    "id": "Light | Geral - 90% Conservador",
    "tier": "Light",
    "tier_label": "Light (até R$ 100k)",
    "itype": "Geral",
    "perfil": "90% Conservador",
    "strategy": "Máximo Histórico",
    "weights": {
      "Tesouro Selic / Fundo Simples": 0.9,
      "ARX Fuji": 0.1
    }
  },
  {
    "id": "Light | Geral - Abrigo",
    "tier": "Light",
    "tier_label": "Light (até R$ 100k)",
    "itype": "Geral",
    "perfil": "Abrigo",
    "strategy": "Máximo Histórico",
    "weights": {
      "Tesouro Selic / Fundo Simples": 0.8,
      "ARX Fuji": 0.05,
      "BNP Paribas Rubi": 0.05,
      "Ibiuna Credit": 0.05,
      "JGP Corporate": 0.05
    }
  },
  {
    "id": "Light | Geral - Abrigo-Ritmo",
    "tier": "Light",
    "tier_label": "Light (até R$ 100k)",
    "itype": "Geral",
    "perfil": "Abrigo-Ritmo",
    "strategy": "Máximo Histórico",
    "weights": {
      "Tesouro Selic / Fundo Simples": 0.7,
      "ARX Fuji": 0.08,
      "BNP Paribas Rubi": 0.08,
      "Ibiuna Credit": 0.07,
      "JGP Corporate": 0.07
    }
  },
  {
    "id": "Light | Geral - Ritmo",
    "tier": "Light",
    "tier_label": "Light (até R$ 100k)",
    "itype": "Geral",
    "perfil": "Ritmo",
    "strategy": "Robustez 360",
    "weights": {
      "Tesouro Selic / Fundo Simples": 0.6,
      "BNP Paribas Rubi": 0.06,
      "ARX Fuji": 0.04,
      "Sparta Deb Inc FIC Incentivados": 0.06,
      "Augme 30 CIC": 0.03,
      "Trend Pre Fixado": 0.03,
      "Kapitalo Kappa": 0.05,
      "Kinea Atlas": 0.03,
      "DIVO11": 0.03,
      "Wellington Ventura Advisory": 0.04,
      "IVVB11": 0.03
    }
  },
  {
    "id": "Light | Geral - Ritmo-Visão",
    "tier": "Light",
    "tier_label": "Light (até R$ 100k)",
    "itype": "Geral",
    "perfil": "Ritmo-Visão",
    "strategy": "Máximo Histórico",
    "weights": {
      "Tesouro Selic / Fundo Simples": 0.5,
      "ARX Fuji": 0.08,
      "BNP Paribas Rubi": 0.06,
      "ARX Hedge Infra": 0.06,
      "Kinea Atlas": 0.06,
      "Genoa Capital Radar": 0.04,
      "Hix Capital HS FIA": 0.1,
      "IVVB11": 0.1
    }
  },
  {
    "id": "Light | Geral - Visão",
    "tier": "Light",
    "tier_label": "Light (até R$ 100k)",
    "itype": "Geral",
    "perfil": "Visão",
    "strategy": "Robustez 360",
    "weights": {
      "Tesouro Selic / Fundo Simples": 0.4,
      "ARX Fuji": 0.07,
      "BNP Paribas Rubi": 0.05,
      "Sparta Deb Inc FIC Incentivados": 0.06,
      "Kinea Deb Incentivadas": 0.03,
      "Trend Pre Fixado": 0.03,
      "Kapitalo Kappa": 0.06,
      "Kinea Atlas": 0.06,
      "Genoa Capital Radar": 0.02,
      "Hix Capital HS FIA": 0.05,
      "DIVO11": 0.03,
      "IVVB11": 0.05,
      "NASD11": 0.04,
      "Wellington Ventura Advisory": 0.04,
      "WRLD11": 0.01
    }
  },
  {
    "id": "Light | Geral - Visão-Oceano",
    "tier": "Light",
    "tier_label": "Light (até R$ 100k)",
    "itype": "Geral",
    "perfil": "Visão-Oceano",
    "strategy": "Robustez 360",
    "weights": {
      "Tesouro Selic / Fundo Simples": 0.3,
      "ARX Fuji": 0.08,
      "Sparta Deb Inc FIC Incentivados": 0.06,
      "Kapitalo Kappa": 0.06,
      "Genoa Capital Radar": 0.04,
      "DIVO11": 0.1,
      "SPX Patriot FIF CIC Ações RL": 0.1,
      "IVVB11": 0.1,
      "WRLD11": 0.07,
      "NASD11": 0.05,
      "Wellington Ventura Advisory": 0.04
    }
  },
  {
    "id": "Light | Geral - Oceano",
    "tier": "Light",
    "tier_label": "Light (até R$ 100k)",
    "itype": "Geral",
    "perfil": "Oceano",
    "strategy": "Robustez 360",
    "weights": {
      "Tesouro Selic / Fundo Simples": 0.2,
      "ARX Fuji": 0.04,
      "BNP Paribas Rubi": 0.04,
      "Sparta Deb Inc FIC Incentivados": 0.04,
      "Kinea Deb Incentivadas": 0.03,
      "Trend Pre Fixado": 0.03,
      "Kapitalo Kappa": 0.06,
      "Kinea Atlas": 0.06,
      "Dahlia Total Return": 0.03,
      "SPX Patriot FIF CIC Ações RL": 0.1,
      "DIVO11": 0.09,
      "IVVB11": 0.1,
      "WRLD11": 0.09,
      "NASD11": 0.05,
      "Wellington Ventura Advisory": 0.04
    }
  },
  {
    "id": "Normal | Geral - Reserva",
    "tier": "Normal",
    "tier_label": "Normal (acima de R$ 100k)",
    "itype": "Geral",
    "perfil": "Reserva",
    "strategy": "Robustez 360",
    "weights": {
      "Tesouro Selic / Fundo Simples": 1
    }
  },
  {
    "id": "Normal | Geral - 90% Conservador",
    "tier": "Normal",
    "tier_label": "Normal (acima de R$ 100k)",
    "itype": "Geral",
    "perfil": "90% Conservador",
    "strategy": "Máximo Histórico",
    "weights": {
      "Tesouro Selic / Fundo Simples": 0.9,
      "ARX Fuji": 0.1
    }
  },
  {
    "id": "Normal | Geral - Abrigo",
    "tier": "Normal",
    "tier_label": "Normal (acima de R$ 100k)",
    "itype": "Geral",
    "perfil": "Abrigo",
    "strategy": "Robustez 360",
    "weights": {
      "Tesouro Selic / Fundo Simples": 0.8,
      "ARX Fuji": 0.05,
      "BNP Paribas Rubi": 0.05,
      "Ibiuna Credit": 0.05,
      "JGP Corporate": 0.05
    }
  },
  {
    "id": "Normal | Geral - Abrigo-Ritmo",
    "tier": "Normal",
    "tier_label": "Normal (acima de R$ 100k)",
    "itype": "Geral",
    "perfil": "Abrigo-Ritmo",
    "strategy": "Robustez 360",
    "weights": {
      "Tesouro Selic / Fundo Simples": 0.7,
      "ARX Fuji": 0.08,
      "BNP Paribas Rubi": 0.08,
      "Ibiuna Credit": 0.07,
      "JGP Corporate": 0.07
    }
  },
  {
    "id": "Normal | Geral - Ritmo",
    "tier": "Normal",
    "tier_label": "Normal (acima de R$ 100k)",
    "itype": "Geral",
    "perfil": "Ritmo",
    "strategy": "Robustez 360",
    "weights": {
      "Tesouro Selic / Fundo Simples": 0.6,
      "ARX Fuji": 0.04,
      "BNP Paribas Rubi": 0.04,
      "Ibiuna Credit": 0.04,
      "ARX Hedge Infra": 0.06,
      "Sparta Deb Inc FIC Incentivados": 0.04,
      "Verde AM X60": 0.05,
      "DIVO11": 0.03,
      "SPX Patriot FIF CIC Ações RL": 0.03,
      "IVVB11": 0.04,
      "Wellington Ventura Advisory": 0.03
    }
  },
  {
    "id": "Normal | Geral - Ritmo-Visão",
    "tier": "Normal",
    "tier_label": "Normal (acima de R$ 100k)",
    "itype": "Geral",
    "perfil": "Ritmo-Visão",
    "strategy": "Robustez 360",
    "weights": {
      "Tesouro Selic / Fundo Simples": 0.5,
      "ARX Fuji": 0.05,
      "BNP Paribas Rubi": 0.05,
      "Ibiuna Credit": 0.04,
      "ARX Hedge Infra": 0.06,
      "Sparta Deb Inc FIC Incentivados": 0.04,
      "Verde AM X60": 0.06,
      "SPX Patriot FIF CIC Ações RL": 0.05,
      "DIVO11": 0.04,
      "IVVB11": 0.06,
      "Wellington Ventura Advisory": 0.04,
      "WRLD11": 0.01
    }
  },
  {
    "id": "Normal | Geral - Visão",
    "tier": "Normal",
    "tier_label": "Normal (acima de R$ 100k)",
    "itype": "Geral",
    "perfil": "Visão",
    "strategy": "Robustez 360",
    "weights": {
      "Tesouro Selic / Fundo Simples": 0.4,
      "ARX Fuji": 0.06,
      "Ibiuna Credit": 0.06,
      "BNP Paribas Rubi": 0.05,
      "ARX Hedge Infra": 0.06,
      "Sparta Deb Inc FIC Incentivados": 0.05,
      "Verde AM X60": 0.05,
      "DIVO11": 0.05,
      "SPX Patriot FIF CIC Ações RL": 0.05,
      "IVVB11": 0.05,
      "NASD11": 0.05,
      "Wellington Ventura Advisory": 0.04,
      "WRLD11": 0.03
    }
  },
  {
    "id": "Normal | Geral - Visão-Oceano",
    "tier": "Normal",
    "tier_label": "Normal (acima de R$ 100k)",
    "itype": "Geral",
    "perfil": "Visão-Oceano",
    "strategy": "Robustez 360",
    "weights": {
      "Tesouro Selic / Fundo Simples": 0.3,
      "BNP Paribas Rubi": 0.06,
      "ARX Fuji": 0.05,
      "Ibiuna Credit": 0.04,
      "ARX Hedge Infra": 0.06,
      "Sparta Deb Inc FIC Incentivados": 0.05,
      "Kinea Atlas": 0.04,
      "Kapitalo Kappa": 0.02,
      "DIVO11": 0.08,
      "SPX Patriot FIF CIC Ações RL": 0.08,
      "IVVB11": 0.07,
      "WRLD11": 0.06,
      "NASD11": 0.05,
      "Wellington Ventura Advisory": 0.04
    }
  },
  {
    "id": "Normal | Geral - Oceano",
    "tier": "Normal",
    "tier_label": "Normal (acima de R$ 100k)",
    "itype": "Geral",
    "perfil": "Oceano",
    "strategy": "Robustez 360",
    "weights": {
      "Tesouro Selic / Fundo Simples": 0.2,
      "BNP Paribas Rubi": 0.05,
      "ARX Fuji": 0.04,
      "Ibiuna Credit": 0.04,
      "ARX Hedge Infra": 0.06,
      "Sparta Deb Inc FIC Incentivados": 0.04,
      "Kapitalo Kappa": 0.04,
      "Kinea Atlas": 0.04,
      "DIVO11": 0.1,
      "SPX Patriot FIF CIC Ações RL": 0.1,
      "IVVB11": 0.1,
      "WRLD11": 0.1,
      "NASD11": 0.05,
      "Wellington Ventura Advisory": 0.04
    }
  },
  {
    "id": "Normal | IQ - Reserva",
    "tier": "Normal",
    "tier_label": "Normal (acima de R$ 100k)",
    "itype": "IQ",
    "perfil": "Reserva",
    "strategy": "Robustez 360",
    "weights": {
      "Tesouro Selic / Fundo Simples": 1
    }
  },
  {
    "id": "Normal | IQ - 90% Conservador",
    "tier": "Normal",
    "tier_label": "Normal (acima de R$ 100k)",
    "itype": "IQ",
    "perfil": "90% Conservador",
    "strategy": "Robustez 360",
    "weights": {
      "Tesouro Selic / Fundo Simples": 0.9,
      "ARX Fuji": 0.05,
      "VALORA GUARDIAN ADVISORY FIDC – RL": 0.05
    }
  },
  {
    "id": "Normal | IQ - Abrigo",
    "tier": "Normal",
    "tier_label": "Normal (acima de R$ 100k)",
    "itype": "IQ",
    "perfil": "Abrigo",
    "strategy": "Robustez 360",
    "weights": {
      "Tesouro Selic / Fundo Simples": 0.8,
      "ARX Fuji": 0.05,
      "Ibiuna Credit": 0.05,
      "Kinea Oportunidade FIM": 0.05,
      "VALORA GUARDIAN ADVISORY FIDC – RL": 0.05
    }
  },
  {
    "id": "Normal | IQ - Abrigo-Ritmo",
    "tier": "Normal",
    "tier_label": "Normal (acima de R$ 100k)",
    "itype": "IQ",
    "perfil": "Abrigo-Ritmo",
    "strategy": "Robustez 360",
    "weights": {
      "Tesouro Selic / Fundo Simples": 0.7,
      "ARX Fuji": 0.06,
      "Ibiuna Credit": 0.06,
      "JGP Corporate": 0.06,
      "Kinea Oportunidade FIM": 0.06,
      "VALORA GUARDIAN ADVISORY FIDC – RL": 0.06
    }
  },
  {
    "id": "Normal | IQ - Ritmo",
    "tier": "Normal",
    "tier_label": "Normal (acima de R$ 100k)",
    "itype": "IQ",
    "perfil": "Ritmo",
    "strategy": "Robustez 360",
    "weights": {
      "Tesouro Selic / Fundo Simples": 0.6,
      "VALORA GUARDIAN ADVISORY FIDC – RL": 0.05,
      "Kinea Oportunidade FIF": 0.04,
      "ARX Fuji": 0.03,
      "Ibiuna Credit": 0.03,
      "ARX Hedge Infra": 0.04,
      "Verde AM X60": 0.03,
      "SPX Patriot FIF CIC Ações RL": 0.06,
      "DIVO11": 0.03,
      "IVVB11": 0.05,
      "Wellington Ventura Advisory": 0.04
    }
  },
  {
    "id": "Normal | IQ - Ritmo-Visão",
    "tier": "Normal",
    "tier_label": "Normal (acima de R$ 100k)",
    "itype": "IQ",
    "perfil": "Ritmo-Visão",
    "strategy": "Robustez 360",
    "weights": {
      "Tesouro Selic / Fundo Simples": 0.5,
      "ARX Fuji": 0.05,
      "Kinea Oportunidade FIF": 0.05,
      "VALORA GUARDIAN ADVISORY FIDC – RL": 0.05,
      "Ibiuna Credit": 0.04,
      "ARX Hedge Infra": 0.05,
      "Verde AM X60": 0.06,
      "DIVO11": 0.04,
      "SPX Patriot FIF CIC Ações RL": 0.04,
      "IVVB11": 0.04,
      "NASD11": 0.04,
      "Wellington Ventura Advisory": 0.04
    }
  },
  {
    "id": "Normal | IQ - Visão",
    "tier": "Normal",
    "tier_label": "Normal (acima de R$ 100k)",
    "itype": "IQ",
    "perfil": "Visão",
    "strategy": "Robustez 360",
    "weights": {
      "Tesouro Selic / Fundo Simples": 0.4,
      "Kinea Oportunidade FIF": 0.05,
      "BNP Paribas Rubi": 0.04,
      "Ibiuna Credit": 0.04,
      "VALORA GUARDIAN ADVISORY FIDC – RL": 0.04,
      "ARX Hedge Infra": 0.06,
      "Sparta Deb Inc FIC Incentivados": 0.04,
      "Verde AM X60": 0.06,
      "Truxt Long Bias": 0.04,
      "SPX Patriot FIF CIC Ações RL": 0.06,
      "DIVO11": 0.04,
      "IVVB11": 0.04,
      "NASD11": 0.04,
      "Wellington Ventura Advisory": 0.04,
      "WRLD11": 0.01
    }
  },
  {
    "id": "Normal | IQ - Visão-Oceano",
    "tier": "Normal",
    "tier_label": "Normal (acima de R$ 100k)",
    "itype": "IQ",
    "perfil": "Visão-Oceano",
    "strategy": "Robustez 360",
    "weights": {
      "Tesouro Selic / Fundo Simples": 0.3,
      "VALORA GUARDIAN ADVISORY FIDC – RL": 0.05,
      "ARX Fuji": 0.04,
      "BNP Paribas Rubi": 0.04,
      "Ibiuna Credit": 0.04,
      "Kinea Oportunidade FIF": 0.04,
      "ARX Hedge Infra": 0.06,
      "Sparta Deb Inc FIC Incentivados": 0.05,
      "Truxt Long Bias": 0.06,
      "Verde AM X60": 0.06,
      "SPX Patriot FIF CIC Ações RL": 0.07,
      "DIVO11": 0.05,
      "IVVB11": 0.05,
      "NASD11": 0.04,
      "Wellington Ventura Advisory": 0.04,
      "WRLD11": 0.01
    }
  },
  {
    "id": "Normal | IQ - Oceano",
    "tier": "Normal",
    "tier_label": "Normal (acima de R$ 100k)",
    "itype": "IQ",
    "perfil": "Oceano",
    "strategy": "Robustez 360",
    "weights": {
      "Tesouro Selic / Fundo Simples": 0.2,
      "Kinea Oportunidade FIF": 0.05,
      "VALORA GUARDIAN ADVISORY FIDC – RL": 0.03,
      "BNP Paribas Rubi": 0.02,
      "ARX Hedge Infra": 0.04,
      "Truxt Long Bias": 0.06,
      "Verde AM X60": 0.06,
      "Genoa Capital Radar": 0.01,
      "DIVO11": 0.1,
      "SPX Patriot FIF CIC Ações RL": 0.1,
      "WRLD11": 0.14,
      "IVVB11": 0.1,
      "NASD11": 0.05,
      "Wellington Ventura Advisory": 0.04
    }
  }
];
