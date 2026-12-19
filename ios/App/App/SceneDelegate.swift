import UIKit

// SwiftUI maneja la ventana. Una escena que implemente scene(_:openURLContexts:) le sacaría a
// App.swift la entrega de URLs (.onOpenURL): por eso acá solo va lo que SwiftUI no expone.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    // Acceso rápido "Llamar al 911" (mantener apretado el ícono) cuando la app ya estaba abierta.
    func windowScene(
        _ windowScene: UIWindowScene,
        performActionFor shortcutItem: UIApplicationShortcutItem,
        completionHandler: @escaping (Bool) -> Void
    ) {
        completionHandler(AccesoRapido.abrir(shortcutItem))
    }
}

/// Accesos rápidos del ícono de la app (Info.plist → UIApplicationShortcutItems).
enum AccesoRapido {
    static let llamar911 = "uy.mv.transito.llamar911"

    /// Abre el marcador con el 911. iOS pregunta antes de llamar: la app nunca llama sola.
    @discardableResult
    static func abrir(_ item: UIApplicationShortcutItem) -> Bool {
        guard item.type == llamar911, let url = URL(string: "tel://911") else { return false }
        UIApplication.shared.open(url)
        return true
    }
}
