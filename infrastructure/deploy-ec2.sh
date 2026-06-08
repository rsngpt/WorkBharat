#!/bin/bash
# deploy-ec2.sh
# Deployment initialization script to setup the AWS Free Tier EC2 Single Instance baseline.
# Run on the target host as root or a user with sudo privileges.

set -e

echo "=== [1/6] Running System Package Updates ==="
sudo apt-get update -y
sudo apt-get upgrade -y

echo "=== [2/6] Configuring 1.5GB Swap File (OOM Mitigation for Free Tier) ==="
if [ ! -f /swapfile ]; then
    sudo fallocate -l 1.5G /swapfile
    sudo chmod 600 /swapfile
    sudo mkswap /swapfile
    sudo swapon /swapfile
    echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
    echo "Swap file created and enabled successfully."
else
    echo "Swap file already exists. Skipping."
fi

echo "=== [3/6] Installing Docker & Docker Compose ==="
if ! command -v docker &> /dev/null; then
    sudo apt-get install -y apt-transport-https ca-certificates curl gnupg lsb-release
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --yes --dearmor -o /usr/share/keyrings/docker-archive-keyring.gpg
    echo "deb [arch=amd64 signed-by=/usr/share/keyrings/docker-archive-keyring.gpg] https://download.docker.com/linux/ubuntu $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
    sudo apt-get update -y
    sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
    sudo usermod -aG docker ubuntu
    echo "Docker installed successfully."
else
    echo "Docker is already installed."
fi

echo "=== [4/6] Installing Node.js, PM2, & NGINX ==="
if ! command -v node &> /dev/null; then
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
    sudo apt-get install -y nodejs nginx
    sudo npm install -g pm2
    echo "Node.js and PM2 installed."
else
    echo "Node.js is already installed."
fi

echo "=== [5/6] Building Stack & Running PostgreSQL via Docker Compose ==="
# Move to app folder (assumed clone root is /var/www/workbharat)
cd /var/www/workbharat

# Copy env template to .env if missing
if [ ! -f backend/.env ]; then
    cp backend/.env.template backend/.env || true
fi

# Launch DB Container
sudo docker compose up -d

# Build backend
cd backend
npm install
npm run build

# Start backend using PM2
pm2 stop workbharat-api || true
pm2 start dist/index.js --name "workbharat-api"
pm2 save
pm2 startup || true

# Build frontend
cd ../frontend
npm install
npm run build

echo "=== [6/6] Configuring NGINX reverse proxy & Certbot SSL ==="
# Copy Nginx config
sudo cp ../infrastructure/nginx.conf /etc/nginx/sites-available/workbharat
sudo ln -sf /etc/nginx/sites-available/workbharat /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default || true

# Restart NGINX to apply routing
sudo systemctl restart nginx

# Install certbot for SSL
sudo apt-get install -y certbot python3-certbot-nginx

echo "=========================================================================="
echo " Deployment completed successfully!"
echo " "
echo " To enable HTTPS / SSL with Certbot, run the following command:"
echo "   sudo certbot --nginx -d workbharat.yourdomain.com"
echo "=========================================================================="
