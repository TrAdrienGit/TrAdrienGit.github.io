---
tagline: Un exercice de sockets en Python, avec un serveur, des clients et une carte partagée
short: >-
  Exercice d'apprentissage de 2020 : un serveur TCP garde une petite carte, des clients la modifient avec des commandes
  texte et une fenêtre Pygame la redessine en continu.
---
## L'exercice

Apprendre à faire parler deux programmes par le réseau. Le serveur garde une carte de 5 cases sur 5, en herbe ou vide,
et l'enregistre en JSON. Un client tape des commandes, un second programme affiche la carte.

## Comment ça marche

`server.py` écoute sur le port 12800 et surveille ses connexions avec `select`, sans un fil par client. Chaque message est
un texte : `/ping`, `/display`, `/dig 1 3`, `/fill all`, `/broadcast`. Un fil à part peut remplir une case au hasard toutes
les deux secondes. `client_listner.py` demande la carte deux fois par seconde et la dessine avec Pygame.

## Ce que la démo montre

La démo reprend les règles du code, défauts compris.

- Envoyer une commande et suivre les octets à l'aller et au retour.
- Diffuser un message avec `/broadcast`, puis envoyer autre chose depuis un autre client : il lit d'abord le message resté
  dans son tampon.
- Taper `bonjour` : le serveur ne répond rien et le client reste bloqué.
- Taper `/dig a b` : le serveur s'arrête, car il ne vérifie pas ses arguments.

## Bilan

TCP transporte un flux d'octets, pas des messages : un `recv` ne correspond pas forcément à un envoi. À reprendre : délimiter
les messages, lire en continu dans un fil à part et vérifier ce qui arrive avant de l'utiliser.
