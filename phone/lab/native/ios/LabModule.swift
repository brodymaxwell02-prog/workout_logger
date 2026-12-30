import ExpoModulesCore
import ObjectiveC
import UIKit

// Only in the lab build. Notes every touch, every change of a text box, and every moment the screen stood still.
private func note(_ what: String) {
  NSLog("%@", "LABN \(Int(CACurrentMediaTime() * 1000)) \(what)")
}

private func swap(_ type: AnyClass, _ a: Selector, _ b: Selector) {
  if let x = class_getInstanceMethod(type, a), let y = class_getInstanceMethod(type, b) { method_exchangeImplementations(x, y) }
}

extension UIWindow {
  @objc func lab_sendEvent(_ event: UIEvent) {
    for t in event.allTouches ?? [] where t.phase == .began || t.phase == .ended || t.phase == .cancelled {
      let p = t.location(in: nil)
      let phase = t.phase == .began ? "down" : t.phase == .ended ? "up" : "cancelled"
      note("\(phase) \(Int(p.x)),\(Int(p.y)) late \(Int((CACurrentMediaTime() - t.timestamp) * 1000)) \(type(of: self))")
    }
    lab_sendEvent(event)
  }
}

extension UITextField {
  @objc func lab_setAttributedText(_ text: NSAttributedString?) {
    note("rewrite '\(self.text ?? "")' to '\(text?.string ?? "")'\(isFirstResponder ? " while typing" : "")")
    lab_setAttributedText(text)
  }
}

public class LabModule: Module {
  private var last = CACurrentMediaTime()
  private var link: CADisplayLink?
  private var watcher: NSObjectProtocol?

  public func definition() -> ModuleDefinition {
    Name("Lab")

    OnCreate {
      swap(UIWindow.self, #selector(UIWindow.sendEvent(_:)), #selector(UIWindow.lab_sendEvent(_:)))
      swap(UITextField.self, NSSelectorFromString("setAttributedText:"), #selector(UITextField.lab_setAttributedText(_:)))
      self.watcher = NotificationCenter.default.addObserver(forName: UITextField.textDidChangeNotification, object: nil, queue: nil) { n in
        note("text '\((n.object as? UITextField)?.text ?? "")'")
      }
      DispatchQueue.main.async {
        let link = CADisplayLink(target: Ticker { [weak self] in
          guard let self else { return }
          let now = CACurrentMediaTime()
          if now - self.last > 0.15 { note("still for \(Int((now - self.last) * 1000))") }
          self.last = now
        }, selector: #selector(Ticker.tick))
        link.add(to: .main, forMode: .common)
        self.link = link
      }
    }
  }
}

private class Ticker: NSObject {
  let run: () -> Void
  init(_ run: @escaping () -> Void) { self.run = run }
  @objc func tick() { run() }
}
