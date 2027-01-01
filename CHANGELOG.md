# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.2.0](https://github.com/JonnerPaz/PokeShowdownBot/compare/v2.1.0...v2.2.0) (2027-01-01)


### ✨ Features

* **auth:** clarify group and admin requirement in /start messages ([0090f81](https://github.com/JonnerPaz/PokeShowdownBot/commit/0090f81a53db1f1753b0a84577a8e5f7a75ff093))


### 🐛 Bug Fixes

* **battle:** guard SSE heartbeat writes and tournament timeout promises ([3d06c38](https://github.com/JonnerPaz/PokeShowdownBot/commit/3d06c382fa4ea17fc2e3cc720c72dd52ebf6f427))
* **pokemon:** clean dead groups on member check and handle supergroup migrations ([48dd3ca](https://github.com/JonnerPaz/PokeShowdownBot/commit/48dd3ca16137a3a6e23930dfa71acee757b2ad0e))
* **webhook:** forward drop_pending_updates, bind 0.0.0.0, and avoid blocking /health ([652a1dc](https://github.com/JonnerPaz/PokeShowdownBot/commit/652a1dce931d79581cf610f442fde0896be38745))


### 📚 Documentation

* **docs:** add README hero banner and real Arena battle demo GIF ([9264b3f](https://github.com/JonnerPaz/PokeShowdownBot/commit/9264b3f758b3c356703d2f22e30da62411d6a822))
* **domain:** document all gameplay, rate-limit, and spawn constants ([a901df7](https://github.com/JonnerPaz/PokeShowdownBot/commit/a901df7246a76c183e8ce4b04374cc2376a9b6dd))

## [2.1.0](https://github.com/JonnerPaz/PokeShowdownBot/compare/v2.0.0...v2.1.0) (2026-12-29)


### ✨ Features

* **common:** add parsePublicHttpsUrl helper with unit tests ([31f9ae7](https://github.com/JonnerPaz/PokeShowdownBot/commit/31f9ae75a7028733e35c9b7d49c9ecd02b7f5c7e))


### 📚 Documentation

* **battle:** document BattleEngine round pipeline, stat helpers, and abilities ([a40f18a](https://github.com/JonnerPaz/PokeShowdownBot/commit/a40f18a143f79a9780e58fd89878931fb7676db9))
* **domain:** document Prisma atomic guards and transactional invariants ([f32a8ff](https://github.com/JonnerPaz/PokeShowdownBot/commit/f32a8ffbf62b6b48e9989f4e3289ffb5a74454b0))
* **inventory:** document shop netting, in-flight locks, and box filter encoding ([0a75a51](https://github.com/JonnerPaz/PokeShowdownBot/commit/0a75a514b4c176ff1a5c8c4fd4163488fa96d2bd))
* **pokemon:** document concurrency, lifecycle, and session invariants ([251b2ec](https://github.com/JonnerPaz/PokeShowdownBot/commit/251b2ec0ec06a873be9a6d0fc1bd1c854d4f90da))
* **web:** document SSE tickets, Mini App playback guards, and shutdown ([83fd308](https://github.com/JonnerPaz/PokeShowdownBot/commit/83fd3087486b8b54708d7decd9c4570b7651f476))

## [2.0.0](https://github.com/JonnerPaz/PokeShowdownBot/compare/v1.1.0...v2.0.0) (2026-12-28)

### ⚠ BREAKING CHANGES

- Switch bot arquitecture to use webhook instead of long polling
- Add shiny support for pokemons
- Split `ConversationService` into smaller classes
- Split `LoginController` into smaller classes

### ✨ Features

- add bot.catch() global error handler ([0c7e982](https://github.com/JonnerPaz/PokeShowdownBot/commit/0c7e98279fc78aec178c8d99f491b95895462a2e))
- Add nickname command ([d55b659](https://github.com/JonnerPaz/PokeShowdownBot/commit/d55b659bdd0a725d66200c9c8a91a792e5ba5fd5))
- add nickname field ([edc5e0f](https://github.com/JonnerPaz/PokeShowdownBot/commit/edc5e0f5de902b1df28af94100f62f573b806b4d))
- add per-user spawn/catch rate limiter ([58943b6](https://github.com/JonnerPaz/PokeShowdownBot/commit/58943b6294dcb778ac3452e8e6bd836bc090953d))
- Add shiny support for pokemons ([af28b53](https://github.com/JonnerPaz/PokeShowdownBot/commit/af28b538038ccb167cd7af921072e6727a23a62e))
- Add tunnel command ([3457322](https://github.com/JonnerPaz/PokeShowdownBot/commit/34573224e69b02842fbf8c63438194d649bab488))
- Add webhook_url option ([f9421ce](https://github.com/JonnerPaz/PokeShowdownBot/commit/f9421ce59f16acf1eacf3d493e68ef19690ee41b))
- **auth:** integrate donation shortcuts into /start and /help ([965975a](https://github.com/JonnerPaz/PokeShowdownBot/commit/965975acd3096b7c6340d88c7b20cbbab2640fac))
- **auth:** migrate auth commands and conversations to auth feature composer ([6165991](https://github.com/JonnerPaz/PokeShowdownBot/commit/6165991b3cccf2fd859818f50960e0dfee1eb74c))
- **auth:** redesign /start with bilingual quick-start and inline actions ([19834de](https://github.com/JonnerPaz/PokeShowdownBot/commit/19834de68c84f7972d64237e491b28937a5d77b9))
- **auth:** validate telegram init data ([c1bf591](https://github.com/JonnerPaz/PokeShowdownBot/commit/c1bf591efd8b8dfab55e68cbbc2d7bc3dcd4c07d))
- **battle:** add CPU practice rooms, Quick Match queue, and spectator mode ([d6bb302](https://github.com/JonnerPaz/PokeShowdownBot/commit/d6bb302b7fb4b19db15f508d64f0e26b396a6418))
- **battle:** add ephemeral spectator reactions with per-spectator cooldown ([d22c824](https://github.com/JonnerPaz/PokeShowdownBot/commit/d22c824e6326d2fab0594878fac231145164fa4d))
- **battle:** add group bracket tournaments (4/8 players, DM team lock) ([a976403](https://github.com/JonnerPaz/PokeShowdownBot/commit/a976403388e1f5669e09e63f9dde9109e971449b))
- **battle:** add rematch flow and structured battle log events ([ee9ecef](https://github.com/JonnerPaz/PokeShowdownBot/commit/ee9ecef0f64e4a15aee08e97405db8dc59ca83ea))
- **battle:** battle conversation, controller, and mainbot wiring ([f4b21c2](https://github.com/JonnerPaz/PokeShowdownBot/commit/f4b21c2793d188d43ee3dcb5490409a0725a9bd1))
- **battle:** battle stats resolver and battle service with victory rewards ([2c562e6](https://github.com/JonnerPaz/PokeShowdownBot/commit/2c562e67a09ed4e5fc1bda489fa4addb7ba71a85))
- **battle:** domain battle engine, type effectiveness, and unit tests ([4c4c456](https://github.com/JonnerPaz/PokeShowdownBot/commit/4c4c4563f8818fedb2f263ab8d1a710f4b32315d))
- **battle:** expose arena rooms over rest and sse ([05dfde7](https://github.com/JonnerPaz/PokeShowdownBot/commit/05dfde7642f0c85394c6949d6804352a85dcc9e5))
- **battle:** grant battle victory Pokeballs in BattleService, ArenaService, and chat results ([f516ade](https://github.com/JonnerPaz/PokeShowdownBot/commit/f516adedfb5fd96e4ce991529bdc80bc7633fbc7))
- **battle:** harden tournament lifecycle, configurable rewards, and DM custom picker ([5341f56](https://github.com/JonnerPaz/PokeShowdownBot/commit/5341f5668f431b3b6a410b89c4095e8cdb0c425b))
- **battle:** integrate 3v3/6v6 simultaneous rounds into BattleService and Arena API ([f14db43](https://github.com/JonnerPaz/PokeShowdownBot/commit/f14db43a7d6a7ff82823c8a7df94544a425feae4))
- **battle:** localize arena battles and group tournaments with group and DM locales ([5e3a775](https://github.com/JonnerPaz/PokeShowdownBot/commit/5e3a775103eb7e180a8fb1d07e6e848aed42867e))
- **battle:** migrate battle commands and conversation to battle feature composer ([995130d](https://github.com/JonnerPaz/PokeShowdownBot/commit/995130d7e40c6da9c568d75c5ff465a084c49752))
- **battle:** persist BattleMatch history and expose GET /api/me/matches ([69e5a33](https://github.com/JonnerPaz/PokeShowdownBot/commit/69e5a336332be64b0517807bba5d5f5248e2aefb))
- **battle:** retire text battles and simplify mini app arena with native sse ([7e6ce6f](https://github.com/JonnerPaz/PokeShowdownBot/commit/7e6ce6ffbefd4a62b0c59e3d458ea73d28905f03))
- **battle:** run in-memory duel rooms with turns and absences ([dd73d2f](https://github.com/JonnerPaz/PokeShowdownBot/commit/dd73d2f9d70c4400bc266f8174b89c8de309c0ab))
- **battle:** support locked tournament rooms in ArenaService ([df28cc2](https://github.com/JonnerPaz/PokeShowdownBot/commit/df28cc2d3b884f7aa2f3e9f44c970bc591cedc15))
- **battle:** wire held items, signature moves, and field weather/hazards into Arena ([5b37d4a](https://github.com/JonnerPaz/PokeShowdownBot/commit/5b37d4ad4405639a0be1260871fc0a3b8b64a4f8))
- **common:** add escapeHtml and strict Telegram HTML test validator ([a11d377](https://github.com/JonnerPaz/PokeShowdownBot/commit/a11d377a37688a029a15f44953d7887891bfb20d))
- **common:** add group locale override and settings EN/ES message catalog ([bf5e25c](https://github.com/JonnerPaz/PokeShowdownBot/commit/bf5e25cba6a7b25e9311f8d7f84b4e15e79d2683))
- **common:** add typed EN/ES localization engine and message catalogs ([da7b150](https://github.com/JonnerPaz/PokeShowdownBot/commit/da7b150c2061ee32e2ba07e5da52ee98647f991b))
- **common:** migrate bot output to HTML and redesign mobile UI ([53628a3](https://github.com/JonnerPaz/PokeShowdownBot/commit/53628a32f2b167d52840a9230f1a523818c19c5b))
- **config:** add dual-mode polling and dokploy compose stack ([7ebf59d](https://github.com/JonnerPaz/PokeShowdownBot/commit/7ebf59d45de68071eb9e77d118fb5094f3609292))
- **config:** add Fly.io webhook config and slim multi-stage Dockerfile ([5f0538c](https://github.com/JonnerPaz/PokeShowdownBot/commit/5f0538c7bba833ab1437771b0c9a6f47aaf84cf2))
- **config:** add high-speed esbuild production build pipeline ([c3fde73](https://github.com/JonnerPaz/PokeShowdownBot/commit/c3fde738bff37cd00aab29c8bb2c5dcbacfe0d12))
- **config:** add PokeAPI request timeouts and full encounter cleanup on shutdown ([0990021](https://github.com/JonnerPaz/PokeShowdownBot/commit/0990021024da8058770ff02f2bef0f476018b766))
- **config:** add Render free Blueprint and auto-migrate Docker entrypoint ([6f4bc45](https://github.com/JonnerPaz/PokeShowdownBot/commit/6f4bc4553dcebc1b12beb849ac6c8408bb17f6c1))
- **config:** add Supabase pg pool sizing, SSL option, and DIRECT_URL support ([28ba7bf](https://github.com/JonnerPaz/PokeShowdownBot/commit/28ba7bf0122eec8c1606f53bf10957ac119957cc))
- **config:** add zero-devDeps SQL migration runner, tests, and Phase 5 docs ([32515a7](https://github.com/JonnerPaz/PokeShowdownBot/commit/32515a726facc454b867bbe94f90b1e1949bcfca))
- **config:** attach the bot to the proxy network ([ddc3d02](https://github.com/JonnerPaz/PokeShowdownBot/commit/ddc3d02e66eff199b51789533b802e19d89ab5e1))
- containerize dev server in docker compose ([216036e](https://github.com/JonnerPaz/PokeShowdownBot/commit/216036e05f55262a997e6a28de2fabe3085ce861))
- **domain:** add atomic deletePokemonsBatch to PokemonDataSource ([2ac00a6](https://github.com/JonnerPaz/PokeShowdownBot/commit/2ac00a615b6114c95d6b28df4fd9642925d14f96))
- **domain:** add atomic exchangeBalls contract and BallUserField type ([7c642a6](https://github.com/JonnerPaz/PokeShowdownBot/commit/7c642a6d6bcaa7d4dec08a0f4daaa0f160e31bdc))
- **domain:** add atomic giftPokemon transfer and gift constants ([5a42baa](https://github.com/JonnerPaz/PokeShowdownBot/commit/5a42baa86ff3a516231f7425e2ba06c4e9729221))
- **domain:** add battle victory reward rules, milestones, and anti-farm guards ([4c116db](https://github.com/JonnerPaz/PokeShowdownBot/commit/4c116dbd4c0f6de4aca2b7ebdd24a13d7c3a1fc9))
- **domain:** add BattleMatch Prisma model, entity, and datasource ([70df6f2](https://github.com/JonnerPaz/PokeShowdownBot/commit/70df6f2a38195e294f9114af77f82e0e23e71a21))
- **domain:** add GroupChat settings schema, migration, and datasource support ([50f7771](https://github.com/JonnerPaz/PokeShowdownBot/commit/50f77718c6bd4fc650d27f4ef0a044878bb70ffb))
- **domain:** add held items, weather, hazards, flinch, confusion, multi-hit, and stat fidelity ([8957f3b](https://github.com/JonnerPaz/PokeShowdownBot/commit/8957f3b0012cee5a4f78cb32f38c3aa3b299c09a))
- **domain:** add rareCandies, incenses, and GroupMember schema and datasource methods ([0301f8d](https://github.com/JonnerPaz/PokeShowdownBot/commit/0301f8d15e6e13a308399693f7a4d417dcf3e1b4))
- **domain:** add TeamPreset schema, entity, and datasources ([e2c3148](https://github.com/JonnerPaz/PokeShowdownBot/commit/e2c3148deacd952a19abff623a8a28e318dea1a7))
- **domain:** add zero-PokeAPI CPU AI opponent and roster ([e490f27](https://github.com/JonnerPaz/PokeShowdownBot/commit/e490f271591cc384fa6367f8da3fce0cb31e3528))
- **domain:** add zero-PokeAPI stat derivation, move catalog, and battle abilities ([201d36a](https://github.com/JonnerPaz/PokeShowdownBot/commit/201d36a9abfad10152b76af1c48748469a84d491))
- **domain:** implement simultaneous singles BattleEngine v2 with teams and switching ([2b77b95](https://github.com/JonnerPaz/PokeShowdownBot/commit/2b77b9545ead768098c5e59028eca9051f07ee36))
- **domain:** raise SHINY_CAP to 10 and add GroupChat settings schema ([e49a5c9](https://github.com/JonnerPaz/PokeShowdownBot/commit/e49a5c943d08e8e919efbb4f15962eae9af1dd51))
- **domain:** rebalance capture rate with 4-tier interpolation table ([35a219c](https://github.com/JonnerPaz/PokeShowdownBot/commit/35a219c947ff7987ca75bb0372402fdc886834eb))
- enable explicit PokeAPI response caching ([6c7b8ee](https://github.com/JonnerPaz/PokeShowdownBot/commit/6c7b8ee2d27d49da7aadb7d6993eb7ba9c80524b))
- expand wild pokemon pool to gen 9 ([db90cc8](https://github.com/JonnerPaz/PokeShowdownBot/commit/db90cc895cbf1af123594546a8039434cc34dd7b))
- **inline:** integrate auto-retry plugin and implement telegram inline queries ([4087843](https://github.com/JonnerPaz/PokeShowdownBot/commit/4087843201c58df729403576912e9e3d0bf78a27))
- **inventory:** add /shop command with configurable ball exchange rates ([947eb80](https://github.com/JonnerPaz/PokeShowdownBot/commit/947eb800d1ff302e37a6237622c0607e16e4cf5c))
- **inventory:** add Rare Candy and Incense to /shop, /bag, and /use ([e860029](https://github.com/JonnerPaz/PokeShowdownBot/commit/e8600299ada261e6ee353d395c56935f07917756))
- **inventory:** allow higher-tier Pokéballs to buy shop items ([f0e9caa](https://github.com/JonnerPaz/PokeShowdownBot/commit/f0e9caabf67237354bccc3b18557b634060aaf1e))
- **inventory:** implement pokeball tiers, catch rate mechanics, and daily reward streaks ([0698798](https://github.com/JonnerPaz/PokeShowdownBot/commit/0698798ecf1bfb183748bdaec2109bb124711969))
- **inventory:** redesign /shop UI with cancel button and auto-delete timeout ([0b92938](https://github.com/JonnerPaz/PokeShowdownBot/commit/0b92938a089ae83b8655b73b340af66ba2f1b1c8))
- **inventory:** use compact receipt for direct /shop purchases and hide timeout notice ([1330eb4](https://github.com/JonnerPaz/PokeShowdownBot/commit/1330eb4b396250dd07373898851d3ecb9084f4d9))
- **loginController:** Replace `CommandGroup` as composition ([7521172](https://github.com/JonnerPaz/PokeShowdownBot/commit/7521172cfad2bf0a3d3e9c53c2cff37c6cf66f39))
- make encounter rate constants config-driven via env ([a3f879f](https://github.com/JonnerPaz/PokeShowdownBot/commit/a3f879fa2e7306b90b1767e4959be008ba707916))
- migrate to pokenode-ts 2.x and drop axios deps ([28eb2d1](https://github.com/JonnerPaz/PokeShowdownBot/commit/28eb2d1f9e38c9dfcbea1a5ffb9d066fe28a4c18))
- **pokedex:** implement pokedex vertical slice, fix media limits, and add graceful shutdown ([2e6b126](https://github.com/JonnerPaz/PokeShowdownBot/commit/2e6b1262a777359cd557432e6b4f03a12972bc35))
- **pokemon:** add /box filters and safe batch release ([2704c7e](https://github.com/JonnerPaz/PokeShowdownBot/commit/2704c7e41c88cbc50e5cfeeaddab6623cdb6d5f8))
- **pokemon:** add /pokemonsummary detailed stats view ([c15a4ad](https://github.com/JonnerPaz/PokeShowdownBot/commit/c15a4adf7fd724185f09b2327990c6236278513c))
- **pokemon:** add /team command for battle team presets ([b2478c0](https://github.com/JonnerPaz/PokeShowdownBot/commit/b2478c0f57c22863613cdd4e270a2edfea30ed05))
- **pokemon:** add 6-hour scheduled group spawn service with anti-spam pause ([62463ac](https://github.com/JonnerPaz/PokeShowdownBot/commit/62463acbe09883cc0d8a8df257fa18976bb8aec4))
- **pokemon:** add anti-farm checks for group spawns ([de770bb](https://github.com/JonnerPaz/PokeShowdownBot/commit/de770bb48c7304015adf4e5f80c697c948728a92))
- **pokemon:** add audit logs for group spawns and admin grants ([3578997](https://github.com/JonnerPaz/PokeShowdownBot/commit/3578997a8da409a638e2cea416e72682cf824415))
- **pokemon:** add GroupChat Prisma model, entity, and datasource ([fa6db2c](https://github.com/JonnerPaz/PokeShowdownBot/commit/fa6db2c56f362da65bd7468096a2d45761018e06))
- **pokemon:** add minimalist cards and paged keyboards for evolve/shiny/release ([2f0eeaf](https://github.com/JonnerPaz/PokeShowdownBot/commit/2f0eeaf74abcf78208a2f13592cc4564deb3f489))
- **PokemonConversation:** Complete trade flow ([b1af4bd](https://github.com/JonnerPaz/PokeShowdownBot/commit/b1af4bd3d808daea74fe1e21cb4cd41f24ee891d))
- **pokemon:** enforce 100-Pokemon collection cap for new species ([c4560ef](https://github.com/JonnerPaz/PokeShowdownBot/commit/c4560ef2ba921a06af79a3cd09628cbbcb1714ca))
- **pokemon:** enforce group settings and restrict /evolve and /shiny to groups ([554b3e2](https://github.com/JonnerPaz/PokeShowdownBot/commit/554b3e2f0d8a8f86c0388f92a4ef01953fd3c40c))
- **pokemon:** implement interactive /pokemons carousel and harden encounter lifecycle ([4cef1dd](https://github.com/JonnerPaz/PokeShowdownBot/commit/4cef1dda05ed3aac0faed37241691d47bfb12a09))
- **pokemon:** implement multiplayer group chat encounters and ambient spawns ([2f12b39](https://github.com/JonnerPaz/PokeShowdownBot/commit/2f12b390f8515d8a162e52bf2d1a539496f5016f))
- **pokemon:** implement PC storage box system and release with pokeball rewards ([a36cacb](https://github.com/JonnerPaz/PokeShowdownBot/commit/a36cacb12517098f61f28a7cc36a721d65dca1f3))
- **pokemon:** localize collection, box filters, team presets, trades, and catch alerts ([a94ee1f](https://github.com/JonnerPaz/PokeShowdownBot/commit/a94ee1fe8d22a7595489f62061cdbf1ed4038262))
- **pokemon:** migrate pokemon commands and conversations to pokemon feature composer ([1cfec29](https://github.com/JonnerPaz/PokeShowdownBot/commit/1cfec29a086481c5e0714edf9ad52a6f79258e96))
- **pokemon:** restrict generate_pokemon command to developer username ([89857e7](https://github.com/JonnerPaz/PokeShowdownBot/commit/89857e72530a81a4909f012b0e3df6bf17716ba5))
- **pokemon:** rework /team into interactive DM team builder ([47ef922](https://github.com/JonnerPaz/PokeShowdownBot/commit/47ef922c7feadc844be27c78f83e9e59fc161492))
- **pokemon:** rework /trade without conversations and add /gift ([f19783d](https://github.com/JonnerPaz/PokeShowdownBot/commit/f19783d6b139d7f1353b02cfa00fe905ea2199c7))
- **pokemon:** scale /release rewards by evolution stage and rarity ([38d5476](https://github.com/JonnerPaz/PokeShowdownBot/commit/38d5476fffbfe38a0f7b6e0a5bf1b920b097aa85))
- **pokemon:** wire group lifecycle sync, /spawns command, tests, and docs ([6830e1d](https://github.com/JonnerPaz/PokeShowdownBot/commit/6830e1da75c165a9764566b0636ea19fac9d3141))
- **pokemon:** wire per-group settings into spawns, battles, tournaments, and trades ([67f87ae](https://github.com/JonnerPaz/PokeShowdownBot/commit/67f87ae45a0c3a5153ae3772b93831ca6d5c0930))
- **prisma:** add migration for pokemon isInParty column ([0ffe1e2](https://github.com/JonnerPaz/PokeShowdownBot/commit/0ffe1e25d51eb53e956b50ef9ea6a6377ccbb4b1))
- **prisma:** Update pokemon schema ([afc537f](https://github.com/JonnerPaz/PokeShowdownBot/commit/afc537f16a021c39c1206e01bb70888d8091b147))
- **profile:** implement trainer profiles, battle leaderboard, and buddy pokemon ([cab6d51](https://github.com/JonnerPaz/PokeShowdownBot/commit/cab6d510b8a0c84349de6129d31755a7c9e27d9c))
- **profile:** switch /leaderboard to group-only ranking via GroupMember tracking ([ab138aa](https://github.com/JonnerPaz/PokeShowdownBot/commit/ab138aac7a29557aae2029a13a911fe73eb737f9))
- Remove unnecessary singleton ([348aa10](https://github.com/JonnerPaz/PokeShowdownBot/commit/348aa106d71b3ad92ad4b79df48d564e60fdc609))
- Split `ConversationService` into smaller classes ([5d7e977](https://github.com/JonnerPaz/PokeShowdownBot/commit/5d7e97790bf4d03d10e57a1efecc33074733312b))
- Split `LoginController` into smaller classes ([38bb8eb](https://github.com/JonnerPaz/PokeShowdownBot/commit/38bb8ebf30a7d897d82f14d875dd3f7d2461bbb1))
- Switch bot arquitecture to use webhook instead of long polling ([3fee2d0](https://github.com/JonnerPaz/PokeShowdownBot/commit/3fee2d0f6c1054f7a35918670c5e3166c24db3cf))
- **system:** add /donate feature with Telegram Stars and external links ([dc77e27](https://github.com/JonnerPaz/PokeShowdownBot/commit/dc77e279ae86addaa24cf871445a9119887771a1))
- **system:** add admin-only tabbed /settings panel and cached group settings service ([5777873](https://github.com/JonnerPaz/PokeShowdownBot/commit/5777873b3533063668050ae2f8ab6ab45d9da8fe))
- **system:** add global command and callback rate limiting ([949f508](https://github.com/JonnerPaz/PokeShowdownBot/commit/949f508eb99e3b7eb3d1942f397fa7e15212bfba))
- **system:** add structured logger, MetricsService, and /adminstats telemetry ([8065a77](https://github.com/JonnerPaz/PokeShowdownBot/commit/8065a77f3cd7bda6ef9806b7bdb6844c587aa997))
- **system:** add tabbed /settings group configuration panel for admins ([2701452](https://github.com/JonnerPaz/PokeShowdownBot/commit/27014522c769e47c6eeb450f247ad31ed15027ed))
- **SystemController:** Add spanish commands to output ([f9bff40](https://github.com/JonnerPaz/PokeShowdownBot/commit/f9bff4032e9ec21075ed021088f5a9aefc4cf46b))
- **system:** localize auth, economy, profile, pokedex, inline, and admin features ([ed1823f](https://github.com/JonnerPaz/PokeShowdownBot/commit/ed1823fc0cbc695d3342316a91365ac0fc588ed0))
- **system:** migrate system help command to system feature composer ([c346c8e](https://github.com/JonnerPaz/PokeShowdownBot/commit/c346c8ec41b02fff3db542aa142382167960d766))
- **system:** separate user/admin commands and add admin feature slice ([b2ca30d](https://github.com/JonnerPaz/PokeShowdownBot/commit/b2ca30dc9289b049eeb3ea269154a7fe0f57531a))
- **system:** serve the mini app api from the bot container ([868ac11](https://github.com/JonnerPaz/PokeShowdownBot/commit/868ac11c6e6980c8422fad5aa38111937d06a8b7))
- **web:** add /api/me/presets endpoints and Arena lobby preset picker ([b15cdb5](https://github.com/JonnerPaz/PokeShowdownBot/commit/b15cdb514e3d48e64dc47412fc0030c451a3811c))
- **web:** add CPU practice, Quick Match, and spectator UI with docs ([bd8cf8e](https://github.com/JonnerPaz/PokeShowdownBot/commit/bd8cf8ed26d37e93d333e4fa6c5ebe8241c53e5e))
- **web:** add global rate limiting, RoomAuditService, and Admin Web Panel ([1a49354](https://github.com/JonnerPaz/PokeShowdownBot/commit/1a49354691aca3bdf05b7886c1d9ef2decfbf7a6))
- **web:** add localized battle logs, round animations, rematch, and mobile UX ([8b6ae1f](https://github.com/JonnerPaz/PokeShowdownBot/commit/8b6ae1fed8ec147cf7159f5f5d4be8ef11b61eb5))
- **web:** add Match History UI panel to Mini App ([b8e22dd](https://github.com/JonnerPaz/PokeShowdownBot/commit/b8e22dd6b1241f37e75178cecef08ee9e52d6684))
- **web:** add Mini App Admin Panel button to /adminstats ([6095a2d](https://github.com/JonnerPaz/PokeShowdownBot/commit/6095a2d5a808ebedda54dc29edc71891d8988861))
- **web:** add minimal version of the arena mini app client ([e243417](https://github.com/JonnerPaz/PokeShowdownBot/commit/e24341780a4545b2e7f348a92e1afaf0168448cb))
- **web:** add retro SVG icons, Web Audio SFX engine, and battle playback/VFX modules ([d95717c](https://github.com/JonnerPaz/PokeShowdownBot/commit/d95717c6e9284141dffabe4bea50fc953c429336))
- **web:** add tournament-aware Mini App UI and active tournaments in Admin Panel ([94f1c7a](https://github.com/JonnerPaz/PokeShowdownBot/commit/94f1c7a943da00d83c2905416db3425813d00157))
- **web:** display weather, hazards, held items, and localized Phase 3 events in Mini App ([82da260](https://github.com/JonnerPaz/PokeShowdownBot/commit/82da260b07fd827c1bec6508be0f3de00ee545b4))
- **web:** expose POST /battles/:code/reactions and SSE reaction HUD ([bf1ec40](https://github.com/JonnerPaz/PokeShowdownBot/commit/bf1ec40775b3c0849ef5f1de76d7aa2d92730399))
- **web:** overhaul Mini App UI with Retro Handheld RPG battle stage and screens ([516f13c](https://github.com/JonnerPaz/PokeShowdownBot/commit/516f13c61932788241b78b2c070b68eb0e156bd9))
- **web:** redesign Mini App Arena UI with DS Black & White Unova aesthetic ([8e01c5c](https://github.com/JonnerPaz/PokeShowdownBot/commit/8e01c5c8c653a41a7bfb237671ca0cde3240905e))
- **web:** render battle victory rewards and milestones on Mini App result screen ([16a0ac4](https://github.com/JonnerPaz/PokeShowdownBot/commit/16a0ac4c4479130f5c37f1c403da6e0adecf78c1))
- **web:** slow down battle choreography and animations for clearer readability ([2e555b1](https://github.com/JonnerPaz/PokeShowdownBot/commit/2e555b1553833122aec7f24f8439c883ece55c82))
- **web:** update Mini App Arena UI and docs for 3v3/6v6 teams, moves, and switches ([21219d2](https://github.com/JonnerPaz/PokeShowdownBot/commit/21219d2cf22a857acb342be2de9931636721b493))

### 🐛 Bug Fixes

- add timeouts to conversation waits to prevent hangs ([9485503](https://github.com/JonnerPaz/PokeShowdownBot/commit/94855036b9c9a29e49a12e651e37438e84eb0544))
- Add types to pokemons entities ([d76bc57](https://github.com/JonnerPaz/PokeShowdownBot/commit/d76bc571f324952f478d1eec65bf0e614743d6ba))
- **auth:** namespace auth callbacks and guard deleteMessage cleanup ([b06b238](https://github.com/JonnerPaz/PokeShowdownBot/commit/b06b2386eb5ff313ed32d15005a5609bd5aaff36))
- await async controller registration ([afddbfc](https://github.com/JonnerPaz/PokeShowdownBot/commit/afddbfc63bfa690c653a324640b5525a1b6e5b6e))
- **battle:** allow switch-in weather abilities when opponent has 0 HP ([da1a038](https://github.com/JonnerPaz/PokeShowdownBot/commit/da1a03884dfc4cdfb7199cd9e16598b35f41eb5e))
- **battle:** arm arena turn timer before emitting turn SSE events ([df577c1](https://github.com/JonnerPaz/PokeShowdownBot/commit/df577c1097308585d6ec6e4dfb48969b95984cb2))
- **battle:** clear retentionTimers and cooldowns in TournamentService.destroy ([38a2ecb](https://github.com/JonnerPaz/PokeShowdownBot/commit/38a2ecb06a00b7b8e4dca4e0c249655bbb817fda))
- **battle:** drop picks that finish after the room closes ([4ea84c4](https://github.com/JonnerPaz/PokeShowdownBot/commit/4ea84c4cd49a436ff7f298ec837a439fabd9ef88))
- **battle:** guard tournament launchRound and completeMatch against races ([6636ded](https://github.com/JonnerPaz/PokeShowdownBot/commit/6636deddf98dc4f0a97b013f02079d34c1325c2a))
- **battle:** keep engine state immutable and resolve turn-cap battles as draws ([6c37634](https://github.com/JonnerPaz/PokeShowdownBot/commit/6c37634d8dffbea352cb73cdd143f77338d0fdc1))
- **battle:** keep open tournament room alive when Player A leaves lobby ([2323160](https://github.com/JonnerPaz/PokeShowdownBot/commit/23231600713703f5d71b5c84112f0acaf35d8b1d))
- **battle:** loop CPU forced switches on hazard KO and fix CPU timeouts ([11a4084](https://github.com/JonnerPaz/PokeShowdownBot/commit/11a4084d8154ff127a3a584ddba4a4e3639859a9))
- **battle:** preserve group rewardsEnabled and locale on rematch ([3862e9a](https://github.com/JonnerPaz/PokeShowdownBot/commit/3862e9a8123c60012a444c5250c2701aebefa00b))
- **battle:** release participants in forceCloseRoom and expose tournamentId ([bd26e2a](https://github.com/JonnerPaz/PokeShowdownBot/commit/bd26e2ae2600b464e37595a2d37871c68733c8d8))
- **battle:** remove joining player from spectatorIds so forfeit works ([e04f805](https://github.com/JonnerPaz/PokeShowdownBot/commit/e04f80558acefb302c518907cdb5374e68e06540))
- **battle:** require a group chat for battles ([c0c8b72](https://github.com/JonnerPaz/PokeShowdownBot/commit/c0c8b72b7b397fc6c2f2721ec3e3bb425834b513))
- **battle:** reset protectStreak when blocked by flinch, status, or confusion ([43820a8](https://github.com/JonnerPaz/PokeShowdownBot/commit/43820a8205bb0b0aa44eb44c9b3acdfc5d2589da))
- **battle:** stop end-of-turn chip loops once a trainer has no Pokemon left ([97c5aca](https://github.com/JonnerPaz/PokeShowdownBot/commit/97c5acabe8f917e3863199db5f152ba2b2471926))
- **bot:** initialize bot on startup and sanitize registration flow ([2afae6a](https://github.com/JonnerPaz/PokeShowdownBot/commit/2afae6a4630837523624106d7aa59214d7da7fd8))
- **ci:** provide DATABASE_URL fallback for prisma client generation in CI ([2ffe736](https://github.com/JonnerPaz/PokeShowdownBot/commit/2ffe73653e17ac6515abcace35f683e7a92f804d))
- **common:** escape user and pokemon names in battle, pokedex, and profile output ([2398d5b](https://github.com/JonnerPaz/PokeShowdownBot/commit/2398d5b4eaad019623007772c9a57235358410de))
- **common:** prune expired rate-limit and group-activity entries ([ebe3e8e](https://github.com/JonnerPaz/PokeShowdownBot/commit/ebe3e8e82e502e2b38b9397109a143e13bad6f3c))
- **common:** register command menus for default and group scopes ([e9649f0](https://github.com/JonnerPaz/PokeShowdownBot/commit/e9649f0e678ff9efd7ad99b427dc330d7f6bb2c6))
- **common:** stop conversation restart from aborting other trainers' flows ([00e8f05](https://github.com/JonnerPaz/PokeShowdownBot/commit/00e8f05dda94a9f993f36798ce5ecf1ec52c8ee2))
- **config:** add db network aliases and tcp readiness check for dokploy ([c39df47](https://github.com/JonnerPaz/PokeShowdownBot/commit/c39df4743b196c67e35e0d3c0eb499cb1693df16))
- **config:** add esbuild to lockfile and harden dokploy compose ([1b2d83b](https://github.com/JonnerPaz/PokeShowdownBot/commit/1b2d83b1abf4020038afd00c4261fd57ac5f54e1))
- **config:** align package.json with lockfile for frozen-lockfile ci and dokploy builds ([f879d40](https://github.com/JonnerPaz/PokeShowdownBot/commit/f879d4024ca98dd2ebbaebe823c3696e0608ae42))
- **config:** forward GENERATE_ALLOWED_USERNAME in compose files ([cc78d9a](https://github.com/JonnerPaz/PokeShowdownBot/commit/cc78d9a1c60b746591f34b591663111157c31316))
- **config:** harden container startup and dokploy database networking ([47c10a7](https://github.com/JonnerPaz/PokeShowdownBot/commit/47c10a74f7288ea4c1e6123a3585da022fd00d54))
- **config:** render progression cap and back buttons in gameplay settings ([ee216da](https://github.com/JonnerPaz/PokeShowdownBot/commit/ee216dab259f32581d039143159a68f6b99ff57c))
- **config:** skip lifecycle scripts in production Docker runner stage ([8c92fa4](https://github.com/JonnerPaz/PokeShowdownBot/commit/8c92fa45e5958f36cce8ba21a00c4b8998ae50b9))
- **config:** unify compose files and add preflight tcp probe for dokploy ([0cb4816](https://github.com/JonnerPaz/PokeShowdownBot/commit/0cb48160b3a80246e881223176fa568b360548b9))
- **config:** use swarm overlay network and isolate PORT in entrypoint for dokploy ([021e3e6](https://github.com/JonnerPaz/PokeShowdownBot/commit/021e3e652e80fce249414f11a68992ef93dfba8b))
- **datasource:** hydrate PokemonEntity instances in UserDataSource ([7de2d4e](https://github.com/JonnerPaz/PokeShowdownBot/commit/7de2d4ec237a1ba3b6ab262346693e2c70aa26e1))
- **domain:** remove dead code and fix PokemonBuilder.setId ([073c405](https://github.com/JonnerPaz/PokeShowdownBot/commit/073c4053b5352d31f3eb63d1d0f7318d0b203d3d))
- eliminate stale-encounter race by using local conversation state ([df3f2b5](https://github.com/JonnerPaz/PokeShowdownBot/commit/df3f2b5e3b4bb5a795573999f813fe8a54e9ad3e))
- emit single error reply on conversation failures ([8136948](https://github.com/JonnerPaz/PokeShowdownBot/commit/8136948a192ccaa67837505fb1735127fa8185bf))
- **encounter:** allow duplicate catches when party is full and send photos safely ([b0326a4](https://github.com/JonnerPaz/PokeShowdownBot/commit/b0326a42e2e7733901fb61b64386ff2c2fc897b6))
- **evolution:** prevent non-evolving pokemon random spawns and deduct evolution cost ([c9d96d8](https://github.com/JonnerPaz/PokeShowdownBot/commit/c9d96d88bdcd982e6209aebb6279cf9fb88708ef))
- fail fast when webhook setup fails ([a9418b4](https://github.com/JonnerPaz/PokeShowdownBot/commit/a9418b45a491e451ae23741f1732ecf7ff6dc6df))
- few bugs and changes ([7bf0d6b](https://github.com/JonnerPaz/PokeShowdownBot/commit/7bf0d6b810c6d745407db446e4e31d2791c509df))
- handle delete only by the user who request it ([3ec71e6](https://github.com/JonnerPaz/PokeShowdownBot/commit/3ec71e6d4c38aed5970d1d735d3dc72fc81cf9fd))
- handle register only by the user who request it ([e842577](https://github.com/JonnerPaz/PokeShowdownBot/commit/e8425775064e8672df544013c4da504840417971))
- harden inline markdown, daily concurrency, auth callbacks, and error boundary ([153d63c](https://github.com/JonnerPaz/PokeShowdownBot/commit/153d63c9cec48d097f5bab5b527c4ad948e2642a))
- **inventory:** guard Rare Candy usage against concurrent double-spend ([bff1617](https://github.com/JonnerPaz/PokeShowdownBot/commit/bff161726deed2981bb74aa7ef33d21242de88c9))
- **inventory:** make /daily reward claims atomic against races ([d294dbb](https://github.com/JonnerPaz/PokeShowdownBot/commit/d294dbbc3bc2eb202d6de4320605dc01109b1d54))
- **inventory:** prevent Incense double-spend and refund on spawn failure ([0ca3e35](https://github.com/JonnerPaz/PokeShowdownBot/commit/0ca3e351e2fab08327c4c9a3aef8c63ea9a80fae))
- **pokeapi:** resolve builder concurrency and sprite null fallbacks ([39b85cf](https://github.com/JonnerPaz/PokeShowdownBot/commit/39b85cf381d97e559715fb27e8cd8023e97a32f2))
- **pokedex:** fix inline markdown, party filter, and shiny buddy sprites ([b9cf0e8](https://github.com/JonnerPaz/PokeShowdownBot/commit/b9cf0e8c1480c820ab6ba05b012617766f7f4b1a))
- **pokemon:** check party capacity before spending a ball in solo encounters ([550a717](https://github.com/JonnerPaz/PokeShowdownBot/commit/550a7174f054990b5cf34f7cb033bc68ce8f33bb))
- **pokemon:** dismiss text-only /release batch prompt on Cancel ([e8763c2](https://github.com/JonnerPaz/PokeShowdownBot/commit/e8763c21e11a3f35e5f0ef7da264950a88cd9e98))
- **pokemon:** enforce ownership, party bounds, and deterministic ordering ([538c569](https://github.com/JonnerPaz/PokeShowdownBot/commit/538c569b2380a3b7e743c8a12de59e028a18492e))
- **pokemon:** fail closed on scheduled spawn member count errors ([a681903](https://github.com/JonnerPaz/PokeShowdownBot/commit/a681903d8a93003d0c9a9db11e07b4e43e96222e))
- **pokemon:** fix /release text editing, party promotion, and rewards ([9accbe8](https://github.com/JonnerPaz/PokeShowdownBot/commit/9accbe8456d1ba5563bebc58f1ae84c0552f32b5))
- **pokemon:** fix evolution count, buddy migration, and group rate limit ([61271ad](https://github.com/JonnerPaz/PokeShowdownBot/commit/61271ad20a2fdcadecf03ac6499825c83b8311d2))
- **pokemon:** fix infinite last-ball exploit and atomic ball decrement ([8b51cda](https://github.com/JonnerPaz/PokeShowdownBot/commit/8b51cdaf383a29a285afc1c5924bdae92233c293))
- **pokemon:** guard migrateChatId against self-wipe and clean GroupMember ([b35ff31](https://github.com/JonnerPaz/PokeShowdownBot/commit/b35ff312e6cd3dd4d8764a1223deb1300b6a2c00))
- **pokemon:** guard trade acceptance and cancel against concurrent execution ([1183ce2](https://github.com/JonnerPaz/PokeShowdownBot/commit/1183ce22e863a4b480106365461955f001accb02))
- **pokemon:** invoke onCaught only after DB persistence succeeds ([d8b99ea](https://github.com/JonnerPaz/PokeShowdownBot/commit/d8b99ead54e3c943b7bf33c2015fd85391d6e223))
- **pokemon:** keep solo encounter alive when a throw is rate-limited ([97531a4](https://github.com/JonnerPaz/PokeShowdownBot/commit/97531a4ab1e1f42f4bd0fad22d7ea318c9035afe))
- **pokemon:** keep the battle party within its limit after trades ([8fdd4ab](https://github.com/JonnerPaz/PokeShowdownBot/commit/8fdd4ab74f54f16cf6d913e20b242f8148f8b1c8))
- **pokemon:** make /evolve, /shiny, and /release photo-free and concurrent ([871cf60](https://github.com/JonnerPaz/PokeShowdownBot/commit/871cf608aac24d2444471edd3b1420c36b332905))
- **pokemon:** make ball decrements atomic and keep party non-empty on trade ([ec67ca9](https://github.com/JonnerPaz/PokeShowdownBot/commit/ec67ca977a6321df7c4827ede2ab751dedc65751))
- **pokemon:** merge evolution into existing form instead of duplicating rows ([6a17570](https://github.com/JonnerPaz/PokeShowdownBot/commit/6a17570a186a0ffebdea00f78e43351cc910adfe))
- **pokemon:** prevent TypeError in pkmn:buddy when PC Box becomes empty ([2df94d9](https://github.com/JonnerPaz/PokeShowdownBot/commit/2df94d99e2fefced71c99a95f29daa7f44abe789))
- **pokemon:** prevent unbounded map growth in tournament and arena services ([2a7a67a](https://github.com/JonnerPaz/PokeShowdownBot/commit/2a7a67a9b0ac9ddc9f174827359481220edf96e0))
- **pokemon:** rate-limit group catches and deduct balls atomically ([8f10415](https://github.com/JonnerPaz/PokeShowdownBot/commit/8f10415228933f18a9f94bf7535040f35c537162))
- **pokemon:** require a group chat for trades ([75c8dc5](https://github.com/JonnerPaz/PokeShowdownBot/commit/75c8dc57a227b20ee0f4fd67caaea4d56b315f19))
- **pokemon:** require a persisted id before updating a pokemon ([62bdc5a](https://github.com/JonnerPaz/PokeShowdownBot/commit/62bdc5ab668ce20170854ceccd97e255d712870f))
- **pokemon:** resolve markdown entity parse error on usernames with underscores ([0ff58f5](https://github.com/JonnerPaz/PokeShowdownBot/commit/0ff58f5a71b12d8e68a014ce7c0bde320083578f))
- **pokemon:** resolve species and varieties for form-suffixed pokemon ([adf7105](https://github.com/JonnerPaz/PokeShowdownBot/commit/adf7105813a5b7d21c7d73965c32985a949da2c9))
- **pokemon:** resolve trade conversation replay, parallel locking, and self-trade checks ([3701ef4](https://github.com/JonnerPaz/PokeShowdownBot/commit/3701ef4ae805de915a1da5b4fc8bb9f149616180))
- **pokemon:** scope trade confirmation buttons to their trainer ([f99544e](https://github.com/JonnerPaz/PokeShowdownBot/commit/f99544ea328867c9b2b31c08807aa0889ddc0588))
- **pokemon:** serialize group catch attempts with a synchronous reservation mutex ([890de98](https://github.com/JonnerPaz/PokeShowdownBot/commit/890de98539217b66d67543559daa43f5ee34f8ac))
- **pokemon:** use pkmn:noop for release, evolve, and shiny page buttons ([407f568](https://github.com/JonnerPaz/PokeShowdownBot/commit/407f5682cc7cfa255f18080c76b45c15e177aa3c))
- **pokemon:** validate storage callbacks and harden catch/evolve flows ([81560b2](https://github.com/JonnerPaz/PokeShowdownBot/commit/81560b2c124beebfc32515664ddd518542e418c2))
- **profile:** show no-buddy state instead of defaulting to first pokemon ([32c634b](https://github.com/JonnerPaz/PokeShowdownBot/commit/32c634b69473bac2b4b1776f123f3b65dcc0230f))
- register webhook with secret_token ([f62be97](https://github.com/JonnerPaz/PokeShowdownBot/commit/f62be9717471d9cc58bd0e8658f2495aef5802e2))
- Replace throw error with an early return ([a233fa7](https://github.com/JonnerPaz/PokeShowdownBot/commit/a233fa7cc603b83b16a0cb47bd144fdec0f77f60))
- **schema:** migrate telegramId from Int to BigInt to support modern IDs ([a98639a](https://github.com/JonnerPaz/PokeShowdownBot/commit/a98639a58a5ce61ee03327d538e743b760480761))
- scope pokemon encounters by user id to prevent race conditions ([0407078](https://github.com/JonnerPaz/PokeShowdownBot/commit/0407078eac173e5c77d3e139e0f192e5a8b04777))
- scope trade-accept callbacks to the trading chat ([606931c](https://github.com/JonnerPaz/PokeShowdownBot/commit/606931c8be56ebfe55274e27802b49250b6cbb24))
- Send message when pokemon cannot evolve anymore ([6ec3ec2](https://github.com/JonnerPaz/PokeShowdownBot/commit/6ec3ec2292271e354f6cdff212db7cb68185ea18))
- Send pokemon photos where it were requested, not private chat ([646a33c](https://github.com/JonnerPaz/PokeShowdownBot/commit/646a33c94383c70bd89d0e669328f998f87dba4e))
- stops only generating charmeleon in favor of random pokemons ([d017076](https://github.com/JonnerPaz/PokeShowdownBot/commit/d017076fc8b13e14124f3f6c3acd4665e46fa577))
- **system:** handle polling errors, duplicate shutdowns, and server listen errors ([dbadbef](https://github.com/JonnerPaz/PokeShowdownBot/commit/dbadbefb7c100d3ddd7ad47131dd1c47613644c7))
- tie encounters and user lookups to telegramId ([909d393](https://github.com/JonnerPaz/PokeShowdownBot/commit/909d393fd9c4d267fb7985449fc58be59ba0abbf))
- **trade:** validate self-trade with telegramId and sanitize nickname input ([19d3830](https://github.com/JonnerPaz/PokeShowdownBot/commit/19d38309bef123baa13d718e135c3310c7b615eb))
- typos in conversation enter callbacks ([5804423](https://github.com/JonnerPaz/PokeShowdownBot/commit/58044231804aa06f9756b912abccb885ff0fe216))
- validate username before DB lookup in register ([bdce1b7](https://github.com/JonnerPaz/PokeShowdownBot/commit/bdce1b7f07bf043645185ae598f2769c4f9653bd))
- **web:** avoid interrupting playback/input and clear reactions across rooms ([a8fa81f](https://github.com/JonnerPaz/PokeShowdownBot/commit/a8fa81f839290a06b443af3b3250ddae0a9d9e92))
- **web:** close finished arena SSE streams cleanly without reconnect errors ([8274114](https://github.com/JonnerPaz/PokeShowdownBot/commit/8274114d8625f27a39916514ff4970b18b05b859))
- **web:** enable Express trust proxy for accurate per-IP rate limiting ([d862eab](https://github.com/JonnerPaz/PokeShowdownBot/commit/d862eabbfe9d41f8d6661272344ef944fced8dfa))
- **webhook:** normalize WEBHOOK_SECRET to Telegram-safe characters ([366a6a3](https://github.com/JonnerPaz/PokeShowdownBot/commit/366a6a3297f32828b9c4d8d82e8a17855e014abb))
- **webhook:** sanitize markdown entities and add root error boundary to prevent webhook deadlocks ([61f8f51](https://github.com/JonnerPaz/PokeShowdownBot/commit/61f8f51e5f03e44441a6d804a53fc9bdc8f2c3e2))
- **webhook:** scope webhook POST route and coalesce group spawns ([6650eb8](https://github.com/JonnerPaz/PokeShowdownBot/commit/6650eb8a79cf7bf56478856f1df52d06e70ed141))
- **web:** ignore stale async responses in resyncActiveRoom and quick-match poll ([98967f7](https://github.com/JonnerPaz/PokeShowdownBot/commit/98967f7d238f25057aae551ea03c2e6c501b29a8))
- **web:** preserve leaveRoom errors and reset confirmLeave on battle start ([ac0acde](https://github.com/JonnerPaz/PokeShowdownBot/commit/ac0acde22b594fd035ff308d6d6e8a20aa2a38a1))
- **web:** prevent duplicate battle playback across non-event revisions and background renders ([e91f0a7](https://github.com/JonnerPaz/PokeShowdownBot/commit/e91f0a782daac4493b022605013ad31f70bec49a))
- **web:** prevent SSE streamsByParticipant leak on setup errors ([9b6c364](https://github.com/JonnerPaz/PokeShowdownBot/commit/9b6c364652e8f710fc44098f672f9584973e683e))
- **web:** render draftTeamIds directly in lobby team picker ([976a926](https://github.com/JonnerPaz/PokeShowdownBot/commit/976a926c109e59d5a947754b242bf4012662fc0d))
- **web:** stop SSE reconnect loop and isolate lobby/participant streams ([5616ea2](https://github.com/JonnerPaz/PokeShowdownBot/commit/5616ea2686119e297396921d28354b8dfba23543))

### ⚡ Performance

- **common:** add SlidingWindowStore and O(1) encounter lookup ([776cc48](https://github.com/JonnerPaz/PokeShowdownBot/commit/776cc489055df83872a29de6a04d34118d64d542))
- **domain:** add non-destructive indexes for Pokemon and User lookups ([176be80](https://github.com/JonnerPaz/PokeShowdownBot/commit/176be80ef94b58211f91c21ee6dab4731302196e))
- **pokemon:** optimize /trade flow to remove photo spam and add /trade &lt;name&gt; ([1deaa77](https://github.com/JonnerPaz/PokeShowdownBot/commit/1deaa777e4425ea1455a67f766e34afce6f528de))
- **test:** reuse Vitest workers and enable fsModuleCache ([1c09d71](https://github.com/JonnerPaz/PokeShowdownBot/commit/1c09d71042ad427a71a45651de2d5021e62e0167))
- **web:** avoid Pokemon over-fetching in auth, mutations, and leaderboards ([efc2148](https://github.com/JonnerPaz/PokeShowdownBot/commit/efc21488c918e7448d8cc44f00afcb0bea395e63))
- **web:** bound PokeAPI cache and avoid per-request crypto and fs work ([494866e](https://github.com/JonnerPaz/PokeShowdownBot/commit/494866e983daf0806df611a07a3a0bc8d0bd3198))

### 📚 Documentation

- add battle arena roadmap and document rematch endpoint ([3ee5250](https://github.com/JonnerPaz/PokeShowdownBot/commit/3ee5250162d968b6580c8b6cdfef113ac79bd0c0))
- add contributing guide, code of conduct, security policy, and templates ([31378c6](https://github.com/JonnerPaz/PokeShowdownBot/commit/31378c63d7634a1f149b68598cd3d1a7f360f87e))
- add free cloud deployment guide for Render and Neon ([2f4a975](https://github.com/JonnerPaz/PokeShowdownBot/commit/2f4a975e1af42c2f3445b480f1834537c4d71a0d))
- add Spanish docs in docs/es with 80-col absolute links ([e70538a](https://github.com/JonnerPaz/PokeShowdownBot/commit/e70538a414405f0205a69784db906d997cd824cb))
- **battle:** update documentation, playbooks, and commands list ([6fde7de](https://github.com/JonnerPaz/PokeShowdownBot/commit/6fde7de561e69eb708c9b29e3336ac188810d299))
- **config:** document Fly.io + Supabase deployment and remove compose.dev.yaml ([cda7a90](https://github.com/JonnerPaz/PokeShowdownBot/commit/cda7a904d633924a3a73a570dbead32f76b53b1b))
- **docs:** document /shop command and update Phase 6/7 roadmap ([a2ca7bd](https://github.com/JonnerPaz/PokeShowdownBot/commit/a2ca7bdf27aa4ec20b39de770def98df834a2c6c))
- document /box filters, batch release, and move localization to phase 14 ([83ee804](https://github.com/JonnerPaz/PokeShowdownBot/commit/83ee8046c664429e0e5892c9a89519bd277254c6))
- document /settings and /configuracion group admin commands ([7f14768](https://github.com/JonnerPaz/PokeShowdownBot/commit/7f14768afe69d7f8a337ab86cd854bc101ca9a0c))
- document /team command and mark Phase 9 complete ([d400fea](https://github.com/JonnerPaz/PokeShowdownBot/commit/d400fead943feafce8e042461433424ff1038edd))
- document /tournament mode and mark Phase 11 complete ([f644490](https://github.com/JonnerPaz/PokeShowdownBot/commit/f644490c955f09ae3d8497a3b5ccaba530c3e764))
- document /use command and per-group /leaderboard ([c688736](https://github.com/JonnerPaz/PokeShowdownBot/commit/c6887367a00f32a91e320b2796bf7a60cae44d6c))
- document recreating the bundled postgres volume ([1e7e5a1](https://github.com/JonnerPaz/PokeShowdownBot/commit/1e7e5a140354920a21cd58ac2649e00e2807c2b6))
- document spectator reactions endpoint and mark Phase 10 complete ([aec40f3](https://github.com/JonnerPaz/PokeShowdownBot/commit/aec40f3cefd0d7ef70f31a72a822a54f23c645d5))
- document test:pg, admin web routes, and mark Phases 12-13 complete ([ee33834](https://github.com/JonnerPaz/PokeShowdownBot/commit/ee3383430d7730c22f27cb82914a6fc8a827197f))
- expand roadmap with phases 8 through 13 ([2315dcb](https://github.com/JonnerPaz/PokeShowdownBot/commit/2315dcbcf3180f8fd8da127fc901a5ac4cdd313c))
- mark phase 14 full bot localization as completed ([4478037](https://github.com/JonnerPaz/PokeShowdownBot/commit/4478037c668e417627008fd33021f27a8c8de387))
- modernize readme showcase and remove verbose tunnel tutorials ([5cfdef5](https://github.com/JonnerPaz/PokeShowdownBot/commit/5cfdef50e0ae47340fa5c5ab0ca674daf81f894f))
- refresh AGENTS.md for phases 1-4 and add phase 5 roadmap ([7415548](https://github.com/JonnerPaz/PokeShowdownBot/commit/74155486d5c53a2d3a9f89711671cfd4771d422a))
- refresh TODO, correct test count, and add phase 13 roadmap ([5e0dd69](https://github.com/JonnerPaz/PokeShowdownBot/commit/5e0dd6936ee94c9e1047d9688fda3aed21ccbe6f))
- restructure README and add focused guides ([6f2dd98](https://github.com/JonnerPaz/PokeShowdownBot/commit/6f2dd98c693e507d2e78581bebcdaaf00fcaf5a7))
- rewrite English docs in docs/en with 80-col absolute links ([e1112f1](https://github.com/JonnerPaz/PokeShowdownBot/commit/e1112f1a52a1ad5377637ed8b348e8d61c40a4d0))
- **structure:** document chat-scoped conversations and trade callbacks ([82703b7](https://github.com/JonnerPaz/PokeShowdownBot/commit/82703b78266a2b541157dfab68a18820b4dcb813))
- update AGENTS roadmap and README for phase 5 ([e02b69a](https://github.com/JonnerPaz/PokeShowdownBot/commit/e02b69a515bdaa005668e0f77223942060c90620))
- Update docs to use `WEBHOOK_URL` ([ca01534](https://github.com/JonnerPaz/PokeShowdownBot/commit/ca01534bb206d2e53bf33bfddf785ca42ae5ffa8))
- update project license to MIT ([a1d7758](https://github.com/JonnerPaz/PokeShowdownBot/commit/a1d77587f8881bf6392f027171cda82a74db2534))
- Update readme ([5850426](https://github.com/JonnerPaz/PokeShowdownBot/commit/58504265f3bbccc720f9acf60b13421bae7d5166))
- update README and AGENTS roadmap for phase 11 ([9939b0f](https://github.com/JonnerPaz/PokeShowdownBot/commit/9939b0f9c380a8c5bb7472b7c2998027534cffb5))
- update README, CONTRIBUTING, and AGENTS for bilingual docs ([0f1070e](https://github.com/JonnerPaz/PokeShowdownBot/commit/0f1070eca160ae10286093293e96bb7796024cb7))

## [Unreleased]

### Changed

- **Battle Arena Unification**:
  - Replaced legacy text-based battle conversations with the Telegram Mini App Arena as the sole combat interface.
  - `/battle` command now opens Arena rooms directly (via `startapp` deep-links in groups or `web_app` buttons in private chats).
  - Battles start automatically as soon as both trainers pick their Pokémon without requiring manual host actions.
  - Unified `leave` and `forfeit` into a single intuitive exit action.
  - Transitioned the web stream to native browser `EventSource` authenticated via short-lived HMAC tickets, eliminating manual stream parsing and database hits on reconnect.
  - Added post-battle announcements directly into group chats when duels finish.
  - Single-command dev workflow via `pnpm run --parallel "/^dev:/"`.

## [1.1.0] - 2026-09-29

### Added

- **Multiplayer Group Encounters & Ambient Spawns**:
  - `GroupEncounterService` tracking group chat chatter with dynamic message thresholds (20–40 messages) and cooldowns.
  - Anti-spam burst filtering preventing message flooding from a single user within 2 seconds.
  - Multiplayer Pokéball throw buttons (`gcatch:<ballType>`) with real-time inventory deduction and spook/flee rolls.
  - Atomic double-checked mutex locking preventing double-captures and inventory loss across concurrent throws.
  - 2-minute auto-despawn timer with clean resource teardown.
- **Trainer Profiles & Battle Leaderboard**:
  - `/profile` command rendering custom Trainer Cards with win/loss rates, rank titles, collection counts, and companion buddy sprite.
  - `/leaderboard` command ranking top 10 trainers by PvP victories with medal icons and user positioning.
  - `/buddy` command for inspecting and setting active companion Pokémon.
- **Inventory System & Pokéball Tiers**:
  - `/bag` command viewing Pokéball counts and items.
  - `/daily` reward command with consecutive streak multipliers.
  - Authentic Gen-9 catch rate formulas factoring base catch rates, ball multipliers, and shake checks (`ballTypes.ts`).
- **Pokédex Encyclopedia**:
  - `/pokedex <name|id>` command displaying Pokémon lore flavor text, animated/static sprites, typings, visual stat progress bars, and ownership detection.
- **Turn-Based Battle System**:
  - `/battle` command facilitating interactive PvP battles with 18-type effectiveness matrix, move categories, rate limiting, and automated battle outcome recording.
- **Quality & Community Infrastructure**:
  - Pre-commit and pre-push Git hooks via Husky and lint-staged.
  - Conventional Commits enforcement via Commitlint.
  - GitHub issue forms, pull request template, Code of Conduct, Contributing guide, and Security policy.

### Changed

- Group chat wild encounters now omit the "Run" button to prevent single-member griefing.
- Architectural vertical-slice migration grouping features under `src/features/` with composable functions and dependency injection.
- Replaced class-based controllers and decorator metadata with pure grammY composer factories.

### Fixed

- Telegram legacy Markdown entity parse errors on usernames containing underscores (`_`) via `escapeMarkdown`.
- Webhook 500 retry deadlock resolved with top-level error boundary middleware guaranteeing `200 OK` HTTP responses.
- Telegram 10-media batching limit fix in `sendPokemonPhotos`.

## [1.0.0] - 2026-09-06

### Added

- Initial release of PokeBotShowdown.
- User registration (`/register`) and starter Pokémon selection.
- Solo wild Pokémon generation and capture loop (`/generate_pokemon`).
- Pokémon collection management (`/pokemons`).
- Evolution system (`/evolve`) and shiny variants (`/shiny`).
- Nickname customization (`/nickname`).
- Player-to-player Pokémon trading (`/trade`).
- Account deletion (`/delete_account`) with cascading cleanup.
- Express webhook server with Cloudflare Tunnel development support.
