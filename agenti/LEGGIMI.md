# Il team di agenti

Quattro agenti di livelli diversi che lavorano insieme per migliorare l'app. Si passano il lavoro con i file di questa cartella e si scrivono messaggi tra loro.

| Livello | Agente | Ruolo |
|---|---|---|
| 1 | `ricercatore-ux` | Studia le app simili online → `01-ricerca.md` |
| 2 | `designer-minimal` | Proposta schermata per schermata → `02-proposta.md` |
| 3 | `revisore-lead` | Critica la proposta, decide → `03-decisioni.md`; collauda → `05-collaudo.md` |
| 2 | `sviluppatore-web` | Realizza le decisioni in `index.html` → `04-sviluppo.md` |
| 4 | direttore (Claude, sessione principale) | Coordina, fa commit, porta le modifiche su Android e iPhone |

Flusso: ricerca → proposta ⇄ critica → decisioni → sviluppo ⇄ collaudo → rilascio.
Le definizioni degli agenti sono in `.claude/agents/`: in Claude Code si possono richiamare per nome.
