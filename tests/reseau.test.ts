import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classerAdresses } from '../serveur/reseau.ts';

const c = (address: string, mac = '3c:22:fb:11:22:33', internal = false) => [{ address, family: 'IPv4', internal, mac }];

test('Windows avec WSL, VirtualBox, VPN : le Wi-Fi passe en tête', () => {
  const r = classerAdresses({
    'vEthernet (WSL)': c('172.28.0.1', '00:15:5d:aa:bb:cc'),
    'VirtualBox Host-Only Network': c('192.168.56.1', '0a:00:27:00:00:0b'),
    'Ethernet 3': c('192.168.99.1', '00:50:56:c0:00:08'),
    'OpenVPN TAP-Windows6': c('10.8.0.2'),
    'Connexion au réseau local* 2': c('169.254.10.2'),
    'Wi-Fi': c('192.168.1.24'),
    'Loopback Pseudo-Interface 1': c('127.0.0.1', '00:00:00:00:00:00', true),
  }, '10.8.0.2');
  assert.deepEqual(r, [{ ip: '192.168.1.24', nom: 'Wi-Fi' }]);
});

test('Mac et Linux', () => {
  assert.equal(classerAdresses({ utun3: c('10.2.0.2'), en0: c('192.168.0.12'), bridge100: c('192.168.64.1') }, null)[0].ip, '192.168.0.12');
  assert.equal(classerAdresses({ docker0: c('172.17.0.1', '02:42:ac:11:00:02'), wlp3s0: c('10.0.0.7') }, '10.0.0.7')[0].ip, '10.0.0.7');
});

test('faute de mieux, une carte virtuelle est proposée', () => {
  assert.equal(classerAdresses({ docker0: c('172.17.0.1') }, null).length, 1);
});
