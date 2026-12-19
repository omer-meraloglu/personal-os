import PDFKit
import Vision
import ImageIO
import Foundation

let url = URL(fileURLWithPath: CommandLine.arguments[1])
let maxText = 250_000

// Only parse word/document.xml, never render relationships, media or hyperlinks.
final class WordText: NSObject, XMLParserDelegate {
    private var inText = false
    private var bytes = 0
    var text = ""
    func parser(_ parser: XMLParser, didStartElement elementName: String,
                namespaceURI: String?, qualifiedName: String?, attributes: [String: String]) {
        inText = elementName == "t"
        if elementName == "tab" { text += "\t" }
        if elementName == "br" { text += "\n" }
    }
    func parser(_ parser: XMLParser, foundCharacters string: String) {
        if inText {
            bytes += string.utf8.count
            if bytes > maxText * 4 { parser.abortParsing(); return }
            text += string
        }
    }
    func parser(_ parser: XMLParser, didEndElement elementName: String,
                namespaceURI: String?, qualifiedName: String?) {
        if elementName == "p" { text += "\n" }
        inText = false
    }
}

func readText() throws -> String {
    switch url.pathExtension.lowercased() {
    case "pdf":
        guard let doc = PDFDocument(url: url), !doc.isLocked, doc.pageCount <= 300 else { exit(1) }
        var result = ""
        for index in 0..<doc.pageCount {
            if let text = doc.page(at: index)?.string { result += text + "\n" }
            if result.utf8.count > maxText * 4 { exit(1) }
        }
        return result
    case "xml":
        let data = try Data(contentsOf: url)
        guard data.count <= 4_194_304, let xml = String(data: data, encoding: .utf8),
              !xml.contains("\0"), !xml.contains("<!DOCTYPE") else { exit(1) }
        let parser = XMLParser(data: data)
        let reader = WordText()
        parser.delegate = reader
        parser.shouldProcessNamespaces = true
        parser.shouldResolveExternalEntities = false
        parser.externalEntityResolvingPolicy = .never
        guard parser.parse() else { exit(1) }
        return reader.text
    default:
        guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
              let props = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString:Any],
              let width = props[kCGImagePropertyPixelWidth] as? Int,
              let height = props[kCGImagePropertyPixelHeight] as? Int,
              width > 0, height > 0, width <= 24_000_000 / height else { exit(1) }
        let request = VNRecognizeTextRequest()
        request.usesLanguageCorrection = true
        try VNImageRequestHandler(url: url).perform([request])
        return request.results?.compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n") ?? ""
    }
}
do { print(try readText()) } catch { exit(1) }
