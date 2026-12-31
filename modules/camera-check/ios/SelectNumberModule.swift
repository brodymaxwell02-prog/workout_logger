import ExpoModulesCore
import UIKit

/// Two things React Native does too late for someone who types fast.
///
/// Tapping a box with a number selects it, so typing replaces it. React Native can do this too, but only once the
/// JavaScript has heard about the tap. A digit that was typed by then gets selected as well, and the next one replaces it.
///
/// The first letter in an empty box does not get all of the look of that box, such as being in the middle. React Native
/// notices the difference a moment later and writes the text again. Keys that were waiting are typed during that, and it
/// does not listen then: the box shows 111, but the app only knows about the first 1.
public class SelectNumberModule: Module {
  private var watchers: [NSObjectProtocol] = []

  public func definition() -> ModuleDefinition {
    Name("SelectNumber")

    OnCreate {
      self.watch(UITextField.textDidBeginEditingNotification) { box in
        if box.keyboardType == .numberPad || box.keyboardType == .decimalPad {
          box.selectedTextRange = box.textRange(from: box.beginningOfDocument, to: box.endOfDocument)
        }
        self.dress(box)
      }
      self.watch(UITextField.textDidChangeNotification, self.dress)
    }

    OnDestroy {
      self.watchers.forEach(NotificationCenter.default.removeObserver)
    }
  }

  /// Gives what is typed next in an empty box the whole look of that box.
  private func dress(_ box: UITextField) {
    guard !box.hasText else { return }
    box.typingAttributes = box.defaultTextAttributes
  }

  private func watch(_ name: Notification.Name, _ run: @escaping (UITextField) -> Void) {
    watchers.append(NotificationCenter.default.addObserver(forName: name, object: nil, queue: nil) { note in
      guard let box = note.object as? UITextField else { return }
      // Right after this, the phone itself still puts the cursor somewhere.
      DispatchQueue.main.async {
        if box.isFirstResponder { run(box) }
      }
    })
  }
}
