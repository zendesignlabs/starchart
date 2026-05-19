#!/bin/bash
set -e
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs git build-essential
npm install -g pm2
git clone --branch phase-7-spike https://github.com/zenlara/editor-multiuser.git /opt/editor-multiuser
cd /opt/editor-multiuser/ephemeris-service
npm ci
npm run build
# Operator must scp the .se1 ephe files (or set SE_EPHE_PATH); pm2 start happens after that.
echo "PROVISIONING_DONE" > /tmp/provisioning-done
