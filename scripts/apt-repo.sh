#!/bin/bash
# Flache, signierte APT-Paketquelle für das .deb erzeugen.
# Aufruf: scripts/apt-repo.sh <Ordner mit hausplaner-amd64.deb>
# Erwartet einen importierten GPG-Schlüssel (GNUPGHOME) zum Signieren.
# Ergebnis im selben Ordner: Packages, Packages.gz, Release, InRelease, Release.gpg
set -euo pipefail
cd "$1"
dpkg-scanpackages --multiversion . /dev/null 2>/dev/null | sed 's#^Filename: \./#Filename: #' > Packages
gzip -9kfn Packages
{
  echo "Origin: Hausplaner 3D"
  echo "Label: Hausplaner 3D"
  echo "Suite: stable"
  echo "Codename: stable"
  echo "Architectures: amd64"
  echo "Date: $(LC_ALL=C date -u '+%a, %d %b %Y %H:%M:%S UTC')"
  echo "Description: Hausplaner 3D – Updates aus den GitHub-Releases"
  for h in MD5Sum:md5sum SHA256:sha256sum; do
    echo "${h%%:*}:"
    for f in Packages Packages.gz; do printf ' %s %s %s\n' "$(${h##*:} "$f" | cut -d' ' -f1)" "$(stat -c %s "$f")" "$f"; done
  done
} > Release
gpg --batch --yes --clearsign -o InRelease Release
gpg --batch --yes --detach-sign --armor -o Release.gpg Release
echo "Paketquelle erzeugt: $(grep -E '^Version' Packages)"
