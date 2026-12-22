import XCTest
@testable import QuoteAbbonamenti

/// Inserimento rapido: catalogo e lettore di ricevute. I risultati attesi arrivano dalla versione web:
/// casi-ricevute.json (scritto a mano, lo esegue anche test/catalogo/02-ricevute.js) e parita-web.json (prodotto da index.html con test/catalogo/03-parita-iphone.js).
/// I due file stanno in test/catalogo e project.yml li copia nel bundle delle prove.
final class RicevuteTests: XCTestCase {

    private struct Atteso: Decodable {
        let nome: String
        let cat: String
        let importo: Double?
        let valuta: String?
        let ciclo: Int
        let giorno: Int?
        let mese: Int?
        let dalCatalogo: Bool
        let avvisi: [String]
        var letta: RicevutaLetta { RicevutaLetta(nome: nome, cat: cat, importo: importo, valuta: valuta, ciclo: ciclo, giorno: giorno, mese: mese, dalCatalogo: dalCatalogo, avvisi: avvisi) }
    }
    private struct Caso: Decodable {
        let id: String
        let testo: String
        let oggi: String
        let atteso: Atteso
    }
    private struct Voce: Decodable {
        let nome: String
        let cat: String
        let ciclo: Int
        let sin: [String]
        let debole: Bool
    }
    private struct Ricevuta: Decodable {
        let testo: String
        let atteso: Atteso
    }
    private struct Parita: Decodable {
        let catalogo: [Voce]
        let normalizza: [[String]]
        let ricerche: [[String]]
        let ricevute: [Ricevuta]
    }

    private func leggiFile<T: Decodable>(_ nome: String, _ tipo: T.Type) throws -> T {
        let url = try XCTUnwrap(Bundle(for: RicevuteTests.self).url(forResource: nome, withExtension: "json"), "manca \(nome).json nel bundle delle prove (project.yml)")
        return try JSONDecoder().decode(tipo, from: Data(contentsOf: url))
    }

    // MARK: parità con il web

    func testCasiCondivisi() throws {
        let casi = try leggiFile("casi-ricevute", [Caso].self)
        XCTAssertGreaterThanOrEqual(casi.count, 150)
        for c in casi {
            let oggi = try XCTUnwrap(parseISO(c.oggi), c.id)
            var letta = leggiRicevuta(c.testo, oggi: oggi)
            var attesa = c.atteso.letta
            letta.avvisi.sort()
            attesa.avvisi.sort()
            XCTAssertEqual(letta, attesa, "caso \(c.id)")
        }
    }

    func testParitaConIlWeb() throws {
        let web = try leggiFile("parita-web", Parita.self)

        XCTAssertEqual(CATALOGO.count, web.catalogo.count)
        for (mia, sua) in zip(CATALOGO, web.catalogo) {
            XCTAssertEqual(mia, VoceCatalogo(nome: sua.nome, cat: sua.cat, ciclo: sua.ciclo, sin: sua.sin, debole: sua.debole), sua.nome)
        }

        for coppia in web.normalizza {
            XCTAssertEqual(Array(normalizza(coppia[0]).utf16), Array(coppia[1].utf16), "normalizza(\(coppia[0].debugDescription))")
        }

        var sbagliate = 0
        for coppia in web.ricerche {
            let trovate = cercaCatalogo(coppia[0])
            let mie = trovate.count == CATALOGO.count ? "*" : trovate.map(\.nome).joined(separator: "|")
            if mie != coppia[1] {
                sbagliate += 1
                if sbagliate <= 10 { XCTFail("cerca \(coppia[0].debugDescription): web \(coppia[1]), iPhone \(mie)") }
            }
        }
        XCTAssertEqual(sbagliate, 0, "ricerche diverse dal web")

        var diverse = 0
        for r in web.ricevute {
            let letta = leggiRicevuta(r.testo, oggi: D(2026, 10, 15))
            if letta != r.atteso.letta {
                diverse += 1
                if diverse <= 10 { XCTFail("testo \(String(r.testo.prefix(300)).debugDescription)\nweb    \(r.atteso.letta)\niPhone \(letta)") }
            }
        }
        XCTAssertEqual(diverse, 0, "ricevute lette in modo diverso dal web")
    }

    // MARK: catalogo

    func testCatalogoSenzaDoppi() {
        XCTAssertEqual(CATALOGO.count, 128)
        XCTAssertEqual(Set(CATALOGO.map { normalizza($0.nome) }).count, CATALOGO.count, "nomi doppi")
        var chi: [String: String] = [:]
        for v in CATALOGO {
            XCTAssertNotNil(CATS[v.cat], v.nome)
            XCTAssertTrue([1, 3, 6, 12].contains(v.ciclo), v.nome)
            for termine in [v.nome] + v.sin {
                let k = normalizza(termine)
                XCTAssertTrue(chi[k] == nil || chi[k] == v.nome, "sinonimo doppio: \(termine)")
                chi[k] = v.nome
                XCTAssertTrue(cercaCatalogo(termine).contains(v), "cerca \(termine)")
                XCTAssertEqual(trovaNelCatalogo("abbonamento " + termine)?.nome, v.nome, "trova \(termine)")
            }
        }
    }

    func testRicerca() {
        XCTAssertEqual(cercaCatalogo("disney").first?.nome, "Disney+")
        XCTAssertEqual(cercaCatalogo("Disney Plus").first?.nome, "Disney+")
        XCTAssertEqual(cercaCatalogo("apple tv").first?.nome, "Apple TV+")
        XCTAssertEqual(cercaCatalogo("dazn").first?.nome, "DAZN")
        XCTAssertEqual(cercaCatalogo("tim").first?.nome, "TIM")
        XCTAssertTrue(cercaCatalogo("celeste").isEmpty)
        XCTAssertEqual(cercaCatalogo("   ").count, CATALOGO.count)
        XCTAssertEqual(trovaNelCatalogo("Amazon Prime Video")?.nome, "Prime Video")
        XCTAssertNil(trovaNelCatalogo("Il tuo abbonamento max scade", contesto: "Buongiorno"))
    }

    // MARK: ingressi estremi

    func testIngressiEstremi() {
        let oggi = D(2026, 10, 15)
        let vuoto = leggiRicevuta("", oggi: oggi)
        XCTAssertEqual(vuoto.nome, "")
        XCTAssertNil(vuoto.importo)
        XCTAssertEqual(leggiRicevuta("Netflix\r\nCHF 19.90\r\n19.11.2026\r\n", oggi: oggi).giorno, 19)
        let oltre = leggiRicevuta("CHF 100000.01", oggi: oggi)
        XCTAssertNil(oltre.importo)
        XCTAssertNil(oltre.valuta)
        XCTAssertEqual(leggiRicevuta("CHF 100000", oggi: oggi).importo, MAX_AMOUNT)
        // testi enormi: si leggono solo i primi RIC_MAX_CHARS caratteri e il tempo resta limitato
        for base in ["Netflix CHF 19.90 al mese, addebito il 19.11.2026\n", "1234567890", "1.1.1.1.1.", "CHF ", "1 234 567 ", "Da: Max <a@b.c>\n", "a@", "🎬 ",] {
            let testo = String(repeating: base, count: 100_000 / base.utf16.count)
            let inizio = Date()
            _ = leggiRicevuta(testo, oggi: oggi)
            XCTAssertLessThan(Date().timeIntervalSince(inizio), 5, "lento con \(base.debugDescription)")
        }
    }

    /// `rawAmount` (nuovo) non ha il tetto; `parseAmount` resta quello di prima.
    func testImportiComePrima() {
        XCTAssertEqual(rawAmount("999999"), 999999)
        XCTAssertEqual(["1.200", "5,75", "1'234.50", "CHF 5,75", "999999", "1.234,50", "abc"].map(parseAmount), [1200, 5.75, 1234.5, 5.75, 0, 1234.5, 0])
    }
}
