# Curb

Moniteurs d'énergie Curb : puissance en direct par logement et par circuit.

## Installation

Étapes : 1. Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes. 2. Cherchez **Curb** et cliquez sur **Installer**. 3. Attendez le démarrage du conteneur.

## Configuration

Ouvrez l'onglet **Configuration** et renseignez votre **identifiant** et **mot de passe** Curb, ainsi que l'**ID client d'API** et le **secret client** fournis par Curb. **Tester la connexion** les vérifie ; enregistrez, puis lancez la recherche d'appareils. L'intervalle de rafraîchissement (une minute minimum) et le seuil de forte consommation (en watts) sont facultatifs.

## Utilisation

Chaque site Curb apparaît comme un appareil nommé `Curb <site>`, avec sa consommation, sa production et sa puissance nette en watts, et une mesure de puissance par circuit. Les valeurs viennent du cloud Curb (connexion internet et compte Curb requis ; pas de mode local).

## Scènes et tableaux de bord

- **Déclencheur** _Forte consommation_ : se produit une fois quand la consommation d'un site dépasse le seuil configuré (variables : site, puissance, seuil).
- **Action** _Rafraîchir les mesures Curb_ : lit le cloud maintenant, pour un site ou tous (sorties : sites, consommation).
- **Widget** _Puissance Curb_ : consommation et production en direct par site, avec un bouton de rafraîchissement.

## Aide

Posez votre question sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-curb/issues).
