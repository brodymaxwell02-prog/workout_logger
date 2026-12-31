import ExpoModulesCore
import ObjectiveC
import UIKit

// Only in the build for "noted" tests, see phone/run.mjs. Notes every touch, every change of a text box, and every moment the screen stood still.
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
      // What is under the finger, and what else is waiting for this touch.
      let under = t.view.map { "\(type(of: $0)) '\($0.accessibilityLabel ?? "")'" } ?? "nothing"
      let waiting = (t.gestureRecognizers ?? []).map { "\(type(of: $0)) \($0.state.rawValue)" }.joined(separator: ", ")
      note("\(phase) on \(under), waiting: \(waiting)")
    }
    lab_sendEvent(event)
    for t in event.allTouches ?? [] where t.phase == .ended || t.phase == .cancelled {
      let after = (t.gestureRecognizers ?? []).map { "\(type(of: $0)) \($0.state.rawValue)" }.joined(separator: ", ")
      note("after: \(after)")
    }
  }
}

extension UITextField {
  @objc func lab_setAttributedText(_ text: NSAttributedString?) {
    note("rewrite '\(self.text ?? "")' to '\(text?.string ?? "")'\(isFirstResponder ? " while typing" : "")")
    if isFirstResponder {
      let old = first(attributedText)
      let new = first(text)
      for key in Set(old.keys).union(new.keys) where !((old[key] as? NSObject)?.isEqual(new[key]) ?? (new[key] == nil)) {
        note("differs \(key.rawValue): \(short(old[key])) / \(short(new[key]))")
      }
      for line in Thread.callStackSymbols.dropFirst(2).prefix(7) { note("by \(line.split(separator: " ").dropFirst(3).joined(separator: " ").prefix(150))") }
    }
    lab_setAttributedText(text)
  }

  private func first(_ text: NSAttributedString?) -> [NSAttributedString.Key: Any] {
    guard let text, text.length > 0 else { return [:] }
    return text.attributes(at: 0, effectiveRange: nil)
  }

  private func short(_ value: Any?) -> String {
    value.map { String("\($0)".replacingOccurrences(of: "\n", with: " ").prefix(400)) } ?? "nothing"
  }
}

/// Notes that React Native heard something from a text box, before it does anything with it.
private func hear(_ name: String) {
  let selector = NSSelectorFromString(name)
  guard let type = NSClassFromString("RCTTextInputComponentView"), let method = class_getInstanceMethod(type, selector) else { return note("cannot hear \(name)") }
  typealias Plain = @convention(c) (AnyObject, Selector) -> Void
  let before = unsafeBitCast(method_getImplementation(method), to: Plain.self)
  let block: @convention(block) (AnyObject) -> Void = { view in
    let box = (view as? UIView)?.subviews.compactMap { $0 as? UITextField }.first
    note("heard \(name) '\(box?.text ?? "?")'")
    before(view, selector)
  }
  method_setImplementation(method, imp_implementationWithBlock(block))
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
      hear("textInputDidChange")
      note("opened")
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
