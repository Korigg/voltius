# iPadOS port — technical roadmap

Status: implementation in progress — initial tablet routing, shell adapter and unsigned iPad simulator CI added  
Target branch: `feature/ipados`  
Base branch: `main`  
Architecture: Tauri 2 + React 19 + TypeScript + Rust  
Distribution target: universal iPhone + iPad app, initially through local builds/TestFlight

## 1. Goals and non-goals

The goal is to make Voltius a first-class iPad application rather than an iPhone interface running in compatibility mode. Preserve the existing Rust SSH/SFTP/domain services and reuse existing React components where their interaction model is appropriate.

Success means:
- iPad is declared as a supported device family in generated Xcode projects and CI.
- The app has an adaptive tablet workspace that works in portrait, landscape, narrow Split View windows and Stage Manager.
- Core remote workflows (connect, terminal, multiple sessions, SFTP and file transfer) are usable with touch and hardware keyboard/trackpad.
- Existing iPhone and desktop behavior remains unchanged.
- iPad-specific limitations are explicit, tested and documented.

This project does not promise desktop-only capabilities that iPadOS cannot provide (for example, an unrestricted local shell or direct access to serial hardware).

## 2. Current repository findings

The fork is based on upstream `main`. Initial inspection confirms:

- The app already uses Tauri 2, React 19, TypeScript and Rust. Existing SSH/SFTP code is the preferred backend; do not introduce a second SSH implementation.
- `src/app/App.tsx` currently chooses `MobileShell` for mobile platforms and `DesktopShell` otherwise. iPad therefore follows the phone navigation model.
- `src/components/mobile/MobileShell.tsx` implements a mobile navigation stack, bottom tabs and immersive terminal flow. It should remain the phone experience.
- `src/components/layout/DesktopShell.tsx` contains reusable workspace concepts (vault navigation, host/session panel, main panel and right inspector), but should not simply be forced into a touch layout.
- `src-tauri/tauri.ios.conf.json` declares minimum iOS 16.0 and currently contains upstream bundle identifier/team configuration. A fork must not ship using the upstream team's signing identity.
- `.github/workflows/ios.yml` explicitly documents iPhone-only support and patches generated Xcode project settings to `TARGETED_DEVICE_FAMILY = 1`. The simulator workflow repeats the restriction and launches an iPhone simulator.
- The existing iOS CI signing secrets and App Store Connect credentials belong to the upstream publisher and are not available to this fork. Fork CI must not assume they exist.
- The codebase contains iOS-native integrations and an existing iOS test workflow. Each capability must be validated on iPad; iPhone support alone is not proof of iPad readiness.
- The Rust LAN Sync/Tailscale integration has platform compile-time exclusions for iOS. The iPad app can potentially use an OS-level VPN such as the Tailscale app for network reachability, but that is distinct from embedding Tailscale management in Voltius.

## 3. Proposed application architecture

Use three presentation targets:

1. **iPhone:** existing `MobileShell`, unchanged.
2. **iPad:** new `TabletShell`, built from existing stores, services and suitable panels.
3. **Desktop:** existing `DesktopShell`, unchanged.

Do not classify iPad solely by operating-system identity. The effective layout must respond to the available window size because Split View and Stage Manager can make an iPad window narrow. Keep platform capability detection (native APIs and OS-specific behavior) separate from responsive layout selection.

### Tablet workspace

At wide sizes:
- Left navigation: vaults, folders, hosts and optionally snippets.
- Main workspace: active terminal/session, tabs and split panes.
- Contextual inspector: host details, metrics, processes, forwarding and related tools.

At intermediate sizes:
- Allow the inspector and/or navigation rail to collapse into overlays or drawers.
- Preserve a useful terminal width and avoid permanently consuming the viewport with navigation chrome.

At compact sizes:
- Fall back to a compact navigation pattern, not a scaled-down three-column desktop.

The tablet shell must reuse the existing application stores and connection lifecycle. Avoid duplicating session state, host state, vault logic or backend commands.

## 4. UX and interaction requirements

### Terminal
- Multiple session tabs with clear active-session state.
- Split panes only where the current session/pane model supports reliable lifecycle and resize behavior.
- Correct xterm fit/refit when the window changes size, rotates, enters/exits Split View or the software keyboard appears.
- Touch selection, copy/paste and scroll behavior.
- Hardware keyboard support: standard editing/navigation keys, terminal control keys, escape, tab and documented app shortcuts.
- Pointer and trackpad focus/hover behavior without making hover mandatory.

### Navigation and panels
- Persistent navigation at wide widths; collapsible navigation at narrow widths.
- Contextual inspector with predictable dismissal and state restoration.
- Native-feeling menus and context actions where supported.
- Respect safe areas, keyboard insets, orientation changes and dynamic window size.

### SFTP and files
- Reuse existing SFTP services and transfer engine.
- Provide a tablet-appropriate dual-pane layout when there is enough width; stack or switch panes at compact widths.
- Integrate with iPadOS document picker / Files provider for local file import and export.
- Validate drag-and-drop between panes and Files; do not assume desktop filesystem semantics.
- Verify backgrounding, transfer interruption and resume behavior.

## 5. Capability audit

Every feature must be assigned one of: supported, supported with adaptation, unavailable on iPadOS, or not yet verified.

Initial audit hypotheses (not claims of completed device testing):

| Capability | Initial assessment | Required work |
|---|---|---|
| Remote SSH and authentication | Reuse existing implementation | iPad device and simulator regression tests |
| SSH keys, jump hosts and proxies | Likely reusable | Validate key storage, networking and edge cases |
| Remote terminal | Reuse xterm/session stack | Tablet chrome, keyboard, resize and multi-session tests |
| SFTP transfers | Existing implementation to audit | Files integration, drag/drop, interruption/resume |
| FTP/WebDAV | Not yet verified | Audit plugin/native dependencies and test |
| Port forwarding | Existing backend to audit | Validate iOS networking/background constraints |
| Docker / Proxmox / process and metrics panels | Existing remote features to audit | Verify plugin UI, API and layout on iPad |
| Vault and E2EE sync | Existing implementation to audit | Keychain, lifecycle and recovery tests |
| Face ID / app lock | Native integration exists | Test iPad devices with and without Face ID |
| Team Vault / cloud sessions | Not yet verified | Audit auth, push/lifecycle and tablet workflows |
| Plugins / MCP | Not yet verified | Audit dynamic loading, permissions and native APIs |
| LAN Sync / embedded Tailscale | iOS compile-time exclusions exist | Document unsupported behavior; assess safe alternatives |
| Local terminal / serial console | Not suitable for iPadOS sandbox | Keep unavailable and explain in UI/docs |

## 6. Implementation phases

### Phase 0 — Baseline and safeguards
- Record upstream base commit and keep this work isolated to `feature/ipados`.
- Run existing frontend tests, TypeScript build and available Rust checks.
- Inventory platform gates, native plugins, entitlements, Info.plist usage and iOS workflows.
- Record baseline failures separately from regressions introduced by this branch.

### Phase 1 — Universal iOS/iPadOS build
- Remove the iPhone-only generated-project override.
- Set and verify the universal iPhone/iPad device family in the generated Xcode project.
- Confirm orientation, supported interface orientations, safe-area and launch-screen behavior.
- Replace upstream bundle identifier and signing-team assumptions with fork-owned configuration.
- Make unsigned simulator builds work without Apple signing secrets. Gate archive/TestFlight publishing behind fork-owned secrets.
- Keep generated Xcode artifacts reproducible from Tauri configuration and CI scripts.

### Phase 2 — Responsive shell foundation
- Add tablet layout/capability utilities without conflating OS platform and viewport size.
- Add a dedicated `src/components/tablet/` area.
- Implement `TabletShell` with adaptive navigation, workspace and inspector.
- Select the shell at the app entry point while preserving iPhone and desktop paths.
- Add component tests for breakpoint transitions and state preservation.

### Phase 3 — Core remote workflows
- Integrate existing host list, vault selection, session store, terminal view and panel services.
- Add tablet session tabs and robust terminal resizing.
- Adapt host details, snippets and connection flows.
- Adapt SFTP to dual-pane/compact layouts and iPadOS file import/export.
- Validate SSH and SFTP end-to-end on iPad simulators and physical hardware.

### Phase 4 — Productivity interactions
- Hardware keyboard and shortcut handling.
- Pointer/trackpad, focus, context menus and drag-and-drop.
- Multi-session and split-pane workflows.
- Inspector panels and remote operational tools.
- Accessibility audit: VoiceOver labels, focus order, Dynamic Type where applicable and contrast.

### Phase 5 — Feature parity and hardening
- Complete the capability audit for plugins, Team Vault, cloud sync, forwarding, Docker, Proxmox, FTP and WebDAV.
- Fix iPad-specific lifecycle issues: background/foreground, network changes, lock/unlock and memory pressure.
- Add regression tests ensuring iPhone and desktop behavior is not degraded.
- Update user documentation and feature availability messaging.

### Phase 6 — Release readiness
- Build on macOS CI for iPad and iPhone simulator targets.
- Add iPad portrait and landscape screenshot/test coverage.
- Test narrow Split View and Stage Manager window sizes.
- Test at least one physical iPad, including external keyboard and pointer if available.
- Configure fork-owned Apple Developer signing and App Store Connect secrets only if distribution is desired.
- Prepare TestFlight metadata, screenshots, privacy disclosures and AGPL-3.0 source/compliance obligations.

## 7. CI and test strategy

Required automated checks:
- Frontend lint/typecheck/build and unit/component tests.
- Rust formatting, tests and target compilation where CI supports it.
- iOS simulator build with no signing secrets.
- iPhone simulator smoke test to protect existing behavior.
- iPad simulator smoke tests in portrait and landscape.
- E2E SSH/SFTP against a deterministic test server.
- Workflow checks that assert the generated project includes both device families.

Manual acceptance:
- iPad compact, medium and wide window sizes.
- Split View and Stage Manager resize.
- External keyboard, pointer/trackpad and touch-only operation.
- SSH connect/disconnect/reconnect, host-key and authentication flows.
- Multiple sessions, terminal resize, copy/paste and keyboard shortcuts.
- SFTP upload/download, Files integration and interrupted transfers.
- Background/foreground and network/VPN transitions.
- Face ID/app lock on supported hardware.

## 8. Fork-specific release and security rules

- Never reuse upstream Apple signing certificates, provisioning profiles, App Store Connect keys or team ID.
- Use a unique bundle identifier owned by the fork publisher.
- Keep signing and publishing secrets out of repository files and logs.
- Do not enable automatic TestFlight/App Store publishing until fork-owned credentials and app records are configured.
- Preserve AGPL-3.0 license notices and comply with source-distribution obligations for modified binaries.
- Do not commit credentials, private keys, provisioning profiles or real host/vault data.

## 9. Definition of done

The port is ready for a first public beta when:
1. A universal signed build installs on a physical iPad.
2. The tablet shell adapts correctly across window sizes and orientations.
3. SSH and SFTP core workflows pass automated and manual acceptance tests.
4. Existing iPhone and desktop flows pass regression checks.
5. Every feature is documented as supported, adapted, unavailable or still experimental.
6. CI can build and test simulator targets without depending on upstream publisher secrets.
7. Fork-owned signing and release configuration is documented and secure.

## 10. Implementation progress

Initial implementation has started on `feature/ipados`:

- Added `isIPadOSDevice()` to distinguish the iPad device idiom from iOS platform capability detection. It recognizes the iPad user agent and desktop-class iPad user agents (MacIntel with touch points); viewport width remains a separate responsive concern.
- Updated `App.tsx` to route iPadOS to a dedicated lazy-loaded `TabletShell`, while keeping iPhone on `MobileShell` and desktop on `DesktopShell`.
- Added `src/components/tablet/TabletShell.tsx` as a first adaptive presentation adapter. It reuses the established desktop workspace/domain components, hides desktop window controls and collapses the host-session side panel at narrower iPad window widths. This is a foundation, not the finished tablet UX.
- Added `useIsIPadOS()` for iPad-specific behavior and routed the tablet SFTP workspace through the existing iOS-tested `MobileSftpScreen`. This preserves the WebView file-picker and upload/drop behavior already covered by `MobileSftpPane.ios.test.tsx`; the screen is lazy-loaded so desktop builds do not eagerly include the mobile SFTP UI.
- Added `.github/workflows/ios-ipad-validation.yml` to build the unsigned iOS simulator app without upstream Apple signing secrets, assert that the generated Xcode project targets iPhone and iPad, boot an iPad simulator, launch the app and upload logs/screenshots.
- Assigned the fork its own iOS bundle identifier (`com.korigg.voltius`) and removed the upstream Apple Development Team ID. Updated simulator launch and App Store Connect helper defaults so fork builds do not impersonate the upstream app.
- Removed the upstream App Store export-compliance code; the fork must complete its own encryption/export-compliance declarations.
- Removed the iPhone-only Xcode device-family overrides from the iOS build and E2E workflows. The dedicated iPad validation workflow checks the generated universal target family explicitly.
- Added a fast Ubuntu frontend quality workflow to run the production TypeScript/Vite build and existing unit/component test suite independently of the macOS simulator queue.

These changes have been committed to the fork branch. They have not yet been validated by a successful macOS GitHub Actions run or on physical iPad hardware.

## 11. Next engineering tasks

1. Verify the first iPad simulator workflow and fix any build or launch failures.
2. Add responsive tablet navigation and panel affordances beyond the initial desktop-shell adapter.
3. Audit the full platform detection/bootstrap flow and reusable mobile/desktop components.
4. Audit iOS Tauri plugins, entitlements, native Rust modules and Files/document-picker behavior.
5. Add iPad UI and E2E tests for portrait, landscape, Split View, Stage Manager, keyboard, SSH and SFTP.
6. Continue migrating tablet workflows incrementally while protecting iPhone and desktop regressions.
