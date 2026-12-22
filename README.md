# Cipher Neon

A dark cyberpunk theme for Claude Code in the Claude desktop app, by Mrzeapple. A night city sits to the right of your chat and shows how much of your usage limit is gone.

![Cipher Neon in the Claude desktop app, with the sign at 34% of the weekly limit](images/app.png)

![The city in winter at 65% of the 5-hour limit](images/snow.png)

![The city in the rain at 35% of the 5-hour limit](images/rain.png)

The first picture is a real screenshot. The other two are the theme's own artwork, without the app around it.

## What it shows

| Part of the city | What it follows |
|---|---|
| 100 windows and the big sign | Your 5-hour limit. One window lights for each percent. |
| Window colour | Cyan up to 50%, violet up to 80%, magenta after that |
| Rain or snow | How full Claude's context is. More context means heavier weather. |

- If Claude reports no 5-hour limit, the city shows your weekly limit. With neither, it shows context. The sign always says which one you are looking at.
- The sign shows `--` until Claude reports a reading, usually after its first reply.
- Readings update after each of Claude's turns.

## Install

In the desktop app, click **+** next to the message box, then **Plugins**, then **Add marketplace**. Enter `mrzeappleGit/cipher-neon`, then add the plugin.

In a terminal:

```
claude plugin install cipher-neon --marketplace mrzeappleGit/cipher-neon
```

Sessions that are already open need a restart.

## Setting

**Winter months** sets when it snows: December to February (the default) or June to August. It rains the rest of the year. To change it, run this in a Claude Code terminal session:

```
/plugin configure cipher-neon@cipher-neon
```

## Good to know

- The theme is dark only.
- The city is drawn in the Claude app, not in a terminal.
- It has been tried on Windows. Mac and mobile are untested.
- It reads your usage figures and the date on your own computer. It sends nothing anywhere.

## Remove it

```
claude plugin uninstall cipher-neon
```

## Licence

MIT, see [LICENSE](LICENSE). The one exception is `hooks/make-colors.js` and its `.d.ts` file. They come from the mod-making tools in Anthropic's Claude Code and are not covered by this licence.
