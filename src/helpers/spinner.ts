import chalk from 'chalk';

const FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

export async function withSpinner<T>(label: string, task: () => Promise<T>): Promise<T> {
    if (!process.stdout.isTTY) return task();

    let i = 0;
    const render = () =>
        process.stdout.write(`\r${chalk.cyan(FRAMES[i++ % FRAMES.length])}  ${chalk.white(label)}`);

    render();
    const timer = setInterval(render, 80);
    try {
        return await task();
    } finally {
        clearInterval(timer);
        process.stdout.write('\r\x1b[K'); // clear the line
    }
}