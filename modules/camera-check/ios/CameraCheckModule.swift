import ExpoModulesCore
import UIKit

/// Opening the camera where there is none, such as on a Mac mini or a simulated iPhone, closes the whole app.
public class CameraCheckModule: Module {
  public func definition() -> ModuleDefinition {
    Name("CameraCheck")

    AsyncFunction("isThere") { () -> Bool in
      return UIImagePickerController.isSourceTypeAvailable(.camera)
    }.runOnQueue(.main)
  }
}
