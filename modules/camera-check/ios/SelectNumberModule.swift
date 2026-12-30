import ExpoModulesCore
import UIKit

/// Tapping a box with a number selects it, so typing replaces it. React Native can do this too, but only once the
/// JavaScript has heard about the tap. A digit that was typed by then gets selected as well, and the next one replaces it.
public class SelectNumberModule: Module {
  private var watcher: NSObjectProtocol?

  public func definition() -> ModuleDefinition {
    Name("SelectNumber")

    OnCreate {
      self.watcher = NotificationCenter.default.addObserver(
        forName: UITextField.textDidBeginEditingNotification, object: nil, queue: nil
      ) { note in
        guard let box = note.object as? UITextField, box.keyboardType == .numberPad || box.keyboardType == .decimalPad else { return }
        // Right after this, the tap itself still puts the cursor somewhere.
        DispatchQueue.main.async {
          guard box.isFirstResponder else { return }
          box.selectedTextRange = box.textRange(from: box.beginningOfDocument, to: box.endOfDocument)
        }
      }
    }

    OnDestroy {
      if let watcher = self.watcher {
        NotificationCenter.default.removeObserver(watcher)
      }
    }
  }
}
