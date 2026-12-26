import UIKit
import WebKit

/// Wrap the future iPhone app's web content in this view controller.
final class ProtectedWebViewController: UIViewController {
    private let webView: WKWebView
    private let contentURL: URL
    private let privacyCover = UIVisualEffectView(effect: UIBlurEffect(style: .systemUltraThinMaterialDark))
    private var screenshotTimer: Timer?
    private var backgrounded = false

    init(contentURL: URL) {
        self.contentURL = contentURL
        self.webView = WKWebView(frame: .zero, configuration: WKWebViewConfiguration())
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not supported")
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 3/255, green: 3/255, blue: 7/255, alpha: 1)

        webView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(webView)
        privacyCover.translatesAutoresizingMaskIntoConstraints = false
        privacyCover.contentView.backgroundColor = UIColor.black.withAlphaComponent(0.65)
        privacyCover.isHidden = true
        view.addSubview(privacyCover)

        NSLayoutConstraint.activate([
            webView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            webView.topAnchor.constraint(equalTo: view.topAnchor),
            webView.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            privacyCover.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            privacyCover.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            privacyCover.topAnchor.constraint(equalTo: view.topAnchor),
            privacyCover.bottomAnchor.constraint(equalTo: view.bottomAnchor)
        ])

        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(updateProtection),
                           name: UIScreen.capturedDidChangeNotification, object: nil)
        center.addObserver(self, selector: #selector(didTakeScreenshot),
                           name: UIApplication.userDidTakeScreenshotNotification, object: nil)
        center.addObserver(self, selector: #selector(willResignActive),
                           name: UIApplication.willResignActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(didBecomeActive),
                           name: UIApplication.didBecomeActiveNotification, object: nil)

        center.addObserver(self, selector: #selector(updateProtection),
                           name: UIScene.didActivateNotification, object: nil)
        updateProtection()
        webView.load(URLRequest(url: contentURL))
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        updateProtection()
    }

    private var isCaptured: Bool {
        if #available(iOS 17.0, *), let scene = view.window?.windowScene {
            return scene.traitCollection.sceneCaptureState == .active || scene.screen.isCaptured
        }
        return view.window?.windowScene?.screen.isCaptured ?? UIScreen.main.isCaptured
    }

    @objc private func didTakeScreenshot() {
        screenshotTimer?.invalidate()
        screenshotTimer = Timer.scheduledTimer(withTimeInterval: 3, repeats: false) { [weak self] _ in
            self?.screenshotTimer = nil
            self?.updateProtection()
        }
        updateProtection()
    }

    @objc private func willResignActive() {
        backgrounded = true
        updateProtection()
    }

    @objc private func didBecomeActive() {
        backgrounded = false
        updateProtection()
    }

    @objc private func updateProtection() {
        let hidden = isCaptured || backgrounded || screenshotTimer != nil
        privacyCover.isHidden = !hidden
        webView.isHidden = hidden
        webView.accessibilityElementsHidden = hidden
        if hidden { view.bringSubviewToFront(privacyCover) }
    }

    deinit {
        screenshotTimer?.invalidate()
        NotificationCenter.default.removeObserver(self)
    }
}
