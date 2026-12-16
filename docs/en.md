# Curb

Curb energy monitors: live power per home and circuit.

## Installation

Steps: 1. In Gladys, open **Integrations**, then the external integrations store. 2. Search for **Curb** and click **Install**. 3. Wait for the container to start.

## Configuration

Open the **Configuration** tab and fill in your Curb **username**, **password**, and the **API client ID** and **client secret** provided by Curb. Use **Test the connection** to check them, save, then run a device scan. The refresh interval (one minute minimum) and the high consumption threshold (watts) are optional.

## Usage

Each Curb location appears as one device named `Curb <location>`, with its consumption, production and net power in watts, and one power feature per circuit. Values are read from the Curb cloud (an internet connection and a Curb account are required; there is no local mode).

## Scenes and dashboards

- **Trigger** _High consumption_: fires once when a location's consumption goes above the configured threshold (variables: location, power, threshold).
- **Action** _Refresh Curb readings_: reads the cloud now, for one location or all (outputs: locations, consumption).
- **Widget** _Curb power_: live consumption and production per location, with a refresh button.

## Help

Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-curb/issues).
