#!/usr/bin/env python3
"""Apply the AIO UI overlay to a deployed Freeside Mason document root."""
import argparse
import os
from pathlib import Path
import tempfile

SOURCE = Path(__file__).resolve().parent / "aio"
ASSETS = ("navigation.html", "workspace.js", "workspace.css")
EDITS = {
    "elements/menu.html": (
        '<script type="text/javascript" src="<%$fsurl%>elements/cssexpr.js"></script>',
        "<& /aio/navigation.html, \\%menu, $fsurl &>",
    ),
    "search/cust_main.html": (
        "                  'menubar'     => $menubar,",
        """                  'html_init'   => $FS::CurrentUser::CurrentUser->access_right('Bulk send customer notices')
                    ? '<div data-aio-notice-selection hidden></div>' : '',""",
    ),
}


def atomic_write(path, data, mode=0o644):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as output:
        temporary = Path(output.name)
        try:
            output.write(data)
            output.flush()
            os.chmod(temporary, mode)
            temporary.replace(path)
        finally:
            temporary.unlink(missing_ok=True)


def build(root, remove=False):
    plan = {}
    for name, (anchor, extra) in EDITS.items():
        target = root / name
        if target.is_symlink():
            raise ValueError(f"Expected a regular Mason source file at {target}")
        original = target.read_bytes()
        anchor = anchor.encode()
        patched = anchor + b"\n" + extra.encode()
        if original.count(anchor) != 1:
            raise ValueError(f"Cannot identify the integration point in {target}")
        if remove and patched in original:
            plan[target] = original.replace(patched, anchor, 1)
        elif not remove and patched not in original:
            plan[target] = original.replace(anchor, patched, 1)
    return plan


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("document_root", type=Path)
    actions = parser.add_mutually_exclusive_group()
    actions.add_argument("--check", action="store_true")
    actions.add_argument("--remove", action="store_true")
    args = parser.parse_args()
    root = args.document_root.resolve()
    assets_dir = root / "aio"
    try:
        plan = build(root, args.remove)
        assets = {name: (SOURCE / name).read_bytes() for name in ASSETS}
        if assets_dir.exists() or assets_dir.is_symlink():
            if assets_dir.is_symlink() or not assets_dir.is_dir() or not (assets_dir / ".freeside-aio").is_file():
                raise ValueError(f"The existing directory {assets_dir} belongs to another installation")
        if args.check:
            print(f"Compatible document root. {len(plan)} Mason files to patch.")
            return
        if args.remove:
            for target, content in plan.items():
                atomic_write(target, content, target.stat().st_mode & 0o777)
            print("Removed AIO integration from Freeside. Static assets are inert.")
            return
        assets_dir.mkdir(exist_ok=True)
        atomic_write(assets_dir / ".freeside-aio", b"Freeside AIO\n")
        for name, content in assets.items():
            atomic_write(assets_dir / name, content)
        for target, content in plan.items():
            atomic_write(target, content, target.stat().st_mode & 0o777)
        print(f"Installed Freeside AIO in {root}. Open the billing main page to enable it.")
    except (OSError, ValueError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()
