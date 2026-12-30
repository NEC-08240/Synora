/**
 * Beginner C course (subject "C Programming"). Authored data; scripts/seed.js renders it into Topics/Lessons.
 * Every example has an `expected` stdout (optional `stdin`). Expected outputs were derived by hand and are
 * UNVERIFIED until `node scripts/verify-c-examples.js` has run them against a Piston runner (gcc 10).
 * Sizes assume a typical x86-64 gcc target (int = 4 bytes, double = 8).
 */
const r = String.raw;
const INC = '#include <stdio.h>\n';

export const C_COURSE = [
  { topic: 'Getting Started with C', lessons: [
    { title: 'Hello, World and the compile cycle',
      objectives: ['Write, compile and run a minimal C program', 'Explain what the compiler and linker do'],
      theory: ['C source (`.c`) is turned into an executable by the compiler; you then run the executable.', 'With gcc: `gcc hello.c -o hello` then `./hello`.', 'Execution starts in `main`. `#include <stdio.h>` makes `printf` available.', 'Every statement ends with `;`. `\\n` ends a line.'],
      media: ['![Compile cycle: hello.c goes through the compiler and linker to become an executable](/lesson-images/compile-cycle.svg)', '![freeCodeCamp: C Programming Tutorial for Beginners](https://www.youtube.com/watch?v=KJgsSFOSQv0)'],
      examples: [
        { title: 'Hello, World', code: INC + r`int main(void) {
    printf("Hello, World!\n");
    return 0;
}
`, expected: 'Hello, World!\n' },
        { title: 'Two lines', code: INC + r`int main(void) {
    printf("Line one\n");
    printf("Line two\n");
    return 0;
}
`, expected: 'Line one\nLine two\n' }],
      practice: { task: 'Print your name on the first line and your course on the second line.', starter: INC + r`int main(void) {
    printf("Hello, Synora!\n");
    /* Change the text, then add a second printf for your course. */
    return 0;
}
` } },
    { title: 'Structure of a C program',
      objectives: ['Identify headers, `main`, statements and comments', 'Use escape sequences in strings'],
      theory: ['A program is: preprocessor lines (`#include`), then functions; `main` returns an `int` (0 means success).', 'Comments: `/* ... */` and `// ...` are ignored by the compiler.', 'Escape sequences: `\\n` newline, `\\"` a quote, `\\\\` a backslash.'],
      examples: [
        { title: 'Comments and statements', code: INC + r`int main(void) {
    /* block comment */
    printf("Start\n");
    // line comment
    printf("End\n");
    return 0;
}
`, expected: 'Start\nEnd\n' },
        { title: 'Escape sequences', code: INC + r`int main(void) {
    printf("She said \"hi\"\n");
    printf("Path: C:\\temp\n");
    return 0;
}
`, expected: 'She said "hi"\nPath: C:\\temp\n' }],
      practice: { task: 'Print exactly: He said "C is fun" (with the quotes), then a second line: C:\\code', starter: INC + r`int main(void) {
    /* TODO */
    return 0;
}
` } }] },

  { topic: 'Variables, Types and Operators', lessons: [
    { title: 'Variables and data types',
      objectives: ['Declare and initialise `int`, `double` and `char` variables', 'Print them with the right format specifier'],
      theory: ['A variable has a type and a name: `int age = 20;`.', 'Common types: `int` (whole numbers), `double` (decimals), `char` (one character, in single quotes).', 'Format specifiers: `%d` int, `%f` double, `%c` char. `%.2f` prints two decimals.', '`sizeof` gives the size in bytes; sizes depend on the platform.'],
      examples: [
        { title: 'Three types', code: INC + r`int main(void) {
    int age = 20;
    double price = 99.5;
    char grade = 'A';
    printf("%d %.2f %c\n", age, price, grade);
    return 0;
}
`, expected: '20 99.50 A\n' },
        { title: 'sizeof (typical x86-64 gcc)', code: INC + r`int main(void) {
    printf("%zu %zu %zu\n", sizeof(char), sizeof(int), sizeof(double));
    return 0;
}
`, expected: '1 4 8\n' }],
      practice: { task: 'Declare an int, a double and a char with values of your choice and print them on one line separated by spaces.', starter: INC + r`int main(void) {
    /* TODO: declare three variables, then printf */
    return 0;
}
` } },
    { title: 'Operators and type conversion',
      objectives: ['Use arithmetic operators including `%`', 'Predict integer versus floating-point division'],
      theory: ['Arithmetic: `+ - * / %`. `%` is the remainder and works on integers only.', 'Dividing two `int`s gives an `int` (fraction discarded): `7 / 2` is `3`.', 'Make one operand a `double` (or cast: `(double)x`) to get `3.5`.', '`const` marks a value that must not change: `const double PI = 3.14159;`.'],
      examples: [
        { title: 'Quotient and remainder', code: INC + r`int main(void) {
    int a = 17, b = 5;
    printf("%d %d %d\n", a + b, a / b, a % b);
    return 0;
}
`, expected: '22 3 2\n' },
        { title: 'Integer versus floating division', code: INC + r`int main(void) {
    int x = 7;
    printf("%d\n", x / 2);
    printf("%.1f\n", x / 2.0);
    printf("%.1f\n", (double)x / 2);
    return 0;
}
`, expected: '3\n3.5\n3.5\n' }],
      practice: { task: 'Store the marks 70, 80 and 91 in three ints and print their average as a decimal with 2 places (expected 80.33).', starter: INC + r`int main(void) {
    int m1 = 70, m2 = 80, m3 = 91;
    /* TODO: print the average with %.2f */
    return 0;
}
` } }] },

  { topic: 'Input and Output', lessons: [
    { title: 'Formatted output with printf',
      objectives: ['Control width, alignment and precision', 'Use `%x` and `%c` with integers'],
      theory: ['`%5d` right-aligns in width 5; `%-5d` left-aligns; `%05d` pads with zeros.', '`%.3f` prints 3 decimals (rounded).', '`%x` prints an int in hexadecimal; `%c` with an int prints the character with that code (65 is `A` in ASCII).'],
      examples: [
        { title: 'Width and padding', code: INC + r`int main(void) {
    printf("%5d|\n", 42);
    printf("%-5d|\n", 42);
    printf("%05d|\n", 42);
    return 0;
}
`, expected: '   42|\n42   |\n00042|\n' },
        { title: 'Precision, hex, char', code: INC + r`int main(void) {
    printf("%.3f\n", 3.14159);
    printf("%x\n", 255);
    printf("%c\n", 65);
    return 0;
}
`, expected: '3.142\nff\nA\n' }],
      practice: { task: 'Print the number 7 as 007, then 2.5 with 3 decimals (2.500), each on its own line.', starter: INC + r`int main(void) {
    /* TODO */
    return 0;
}
` } },
    { title: 'Reading input with scanf',
      objectives: ['Read an int and a double with `scanf`', 'Check the value `scanf` returns'],
      theory: ['`scanf("%d", &n);` reads an int into `n`; the `&` passes its address.', 'Use `%lf` (not `%f`) to read a `double`.', '`scanf` returns how many items it read; compare with what you expected before using the values.'],
      examples: [
        { title: 'Sum of two numbers', stdin: '7 5\n', code: INC + r`int main(void) {
    int a, b;
    if (scanf("%d %d", &a, &b) != 2) {
        printf("Invalid input\n");
        return 1;
    }
    printf("Sum = %d\n", a + b);
    return 0;
}
`, expected: 'Sum = 12\n' },
        { title: 'Area of a circle', stdin: '2\n', code: INC + r`int main(void) {
    double radius;
    if (scanf("%lf", &radius) != 1) return 1;
    printf("Area = %.2f\n", 3.14159 * radius * radius);
    return 0;
}
`, expected: 'Area = 12.57\n' }],
      practice: { task: 'Read two integers and print their product as "Product = N". Sample input 6 7 gives Product = 42.', starter: INC + r`int main(void) {
    int a, b;
    /* TODO: scanf, check the return value, printf */
    return 0;
}
` } }] },

  { topic: 'Decision Making', lessons: [
    { title: 'if / else if / else',
      objectives: ['Branch on conditions with relational operators', 'Avoid confusing `=` with `==`'],
      theory: ['`if (cond) { ... } else if (cond) { ... } else { ... }`; the first true branch runs.', 'Relational: `< <= > >= == !=`. Logical: `&& || !`.', '`=` assigns, `==` compares. `if (x = 5)` assigns 5 and is always true.', '`n % 2 == 0` tests for an even number.'],
      examples: [
        { title: 'Grade bands', code: INC + r`int main(void) {
    int marks = 72;
    if (marks >= 90) printf("Grade A\n");
    else if (marks >= 75) printf("Grade B\n");
    else if (marks >= 60) printf("Grade C\n");
    else printf("Grade F\n");
    return 0;
}
`, expected: 'Grade C\n' },
        { title: 'Even or odd', code: INC + r`int main(void) {
    int n = 7;
    if (n % 2 == 0) printf("%d is even\n", n);
    else printf("%d is odd\n", n);
    return 0;
}
`, expected: '7 is odd\n' }],
      practice: { task: 'Given int n = -4, print "positive", "negative" or "zero". Expected for -4: negative.', starter: INC + r`int main(void) {
    int n = -4;
    /* TODO */
    return 0;
}
` } },
    { title: 'switch statement',
      objectives: ['Select among integer cases with `switch`', 'Explain fall-through and `break`'],
      theory: ['`switch` compares an integer (or char) against `case` constants.', 'Without `break`, execution falls through into the next case.', '`default` runs when no case matches.'],
      examples: [
        { title: 'Day name', code: INC + r`int main(void) {
    int day = 3;
    switch (day) {
        case 1: printf("Mon\n"); break;
        case 2: printf("Tue\n"); break;
        case 3: printf("Wed\n"); break;
        default: printf("Other\n");
    }
    return 0;
}
`, expected: 'Wed\n' },
        { title: 'Fall-through', code: INC + r`int main(void) {
    int n = 2;
    switch (n) {
        case 1: puts("one");
        case 2: puts("two");
        case 3: puts("three"); break;
        default: puts("other");
    }
    return 0;
}
`, expected: 'two\nthree\n' }],
      practice: { task: 'Using switch on char op = \'*\' with a = 6, b = 3, print the result for + - * /. Expected: 18.', starter: INC + r`int main(void) {
    char op = '*';
    int a = 6, b = 3;
    /* TODO: switch (op) */
    return 0;
}
` } }] },

  { topic: 'Loops', lessons: [
    { title: 'for and while loops',
      objectives: ['Write counting loops with `for`', 'Use `while` when the iteration count is not known up front'],
      theory: ['`for (init; condition; update) body`: e.g. `for (int i = 1; i <= 5; i++)`.', '`while (condition) body` tests before every iteration.', 'Digits of a number: `n % 10` is the last digit, `n / 10` removes it.'],
      examples: [
        { title: 'Sum 1..5', code: INC + r`int main(void) {
    int sum = 0;
    for (int i = 1; i <= 5; i++) sum += i;
    printf("Sum = %d\n", sum);
    return 0;
}
`, expected: 'Sum = 15\n' },
        { title: 'Digits of 1234', code: INC + r`int main(void) {
    int n = 1234, sum = 0, count = 0;
    while (n > 0) {
        sum += n % 10;
        n /= 10;
        count++;
    }
    printf("Digits: %d, Sum: %d\n", count, sum);
    return 0;
}
`, expected: 'Digits: 4, Sum: 10\n' }],
      practice: { task: 'Print the multiplication table of 3 from 3 x 1 to 3 x 5, one line each, like "3 x 1 = 3".', starter: INC + r`int main(void) {
    /* TODO: for loop */
    return 0;
}
` } },
    { title: 'do-while, break and continue',
      objectives: ['Use `do-while` for run-at-least-once loops', 'Skip or stop iterations with `continue` and `break`'],
      theory: ['`do { ... } while (cond);` runs the body once before testing.', '`continue` jumps to the next iteration; `break` leaves the loop.'],
      examples: [
        { title: 'do-while runs once', code: INC + r`int main(void) {
    int i = 10;
    do {
        printf("i=%d\n", i);
        i++;
    } while (i < 5);
    return 0;
}
`, expected: 'i=10\n' },
        { title: 'continue and break', code: INC + r`int main(void) {
    for (int i = 1; i <= 10; i++) {
        if (i % 2 == 0) continue;
        if (i > 7) break;
        printf("%d\n", i);
    }
    return 0;
}
`, expected: '1\n3\n5\n7\n' }],
      practice: { task: 'Print the numbers 1 to 20 that are divisible by 3, stopping once a number greater than 15 is reached. Expected: 3 6 9 12 15, one per line.', starter: INC + r`int main(void) {
    /* TODO */
    return 0;
}
` } }] },

  { topic: 'Functions', lessons: [
    { title: 'Defining and calling functions',
      objectives: ['Write a function with parameters and a return value', 'Declare a prototype before use'],
      theory: ['Form: `return_type name(parameters) { ... return value; }`.', 'A prototype (`int max(int, int);`) lets you call a function defined later in the file.', '`void` means "returns nothing".'],
      examples: [
        { title: 'square', code: INC + r`int square(int n) {
    return n * n;
}

int main(void) {
    printf("%d\n", square(6));
    return 0;
}
`, expected: '36\n' },
        { title: 'Prototype and max', code: INC + r`int max(int a, int b);

int main(void) {
    printf("%d\n", max(8, 12));
    return 0;
}

int max(int a, int b) {
    return a > b ? a : b;
}
`, expected: '12\n' }],
      practice: { task: 'Write int cube(int n) and print cube(3) (expected 27).', starter: INC + r`/* TODO: int cube(int n) */

int main(void) {
    /* printf("%d\n", cube(3)); */
    return 0;
}
` } },
    { title: 'Pass by value and recursion',
      objectives: ['Explain why a function cannot change the caller\'s variable', 'Write a simple recursive function'],
      theory: ['C passes arguments by value: the function works on a copy.', 'A recursive function calls itself and needs a base case to stop.', '`n! = n * (n-1)!` with `0! = 1`.'],
      examples: [
        { title: 'Copy is changed, original is not', code: INC + r`void inc(int x) {
    x++;
}

int main(void) {
    int a = 5;
    inc(a);
    printf("%d\n", a);
    return 0;
}
`, expected: '5\n' },
        { title: 'Factorial', code: INC + r`int fact(int n) {
    if (n <= 1) return 1;
    return n * fact(n - 1);
}

int main(void) {
    printf("%d\n", fact(5));
    return 0;
}
`, expected: '120\n' }],
      practice: { task: 'Write a recursive int sum_to(int n) returning 1+2+...+n and print sum_to(4) (expected 10).', starter: INC + r`/* TODO: int sum_to(int n) */

int main(void) {
    /* printf("%d\n", sum_to(4)); */
    return 0;
}
` } }] },

  { topic: 'Arrays and Strings', lessons: [
    { title: 'Arrays',
      objectives: ['Declare, initialise and traverse an array', 'State that C does not check array bounds'],
      theory: ['`int a[5] = {4, 8, 15, 16, 23};` holds 5 ints, indexed 0 to 4.', 'Loop over the indices to process every element.', 'C does not check bounds: `a[5]` here is undefined behaviour.'],
      examples: [
        { title: 'Sum of an array', code: INC + r`int main(void) {
    int a[5] = {4, 8, 15, 16, 23};
    int sum = 0;
    for (int i = 0; i < 5; i++) sum += a[i];
    printf("Sum = %d\n", sum);
    return 0;
}
`, expected: 'Sum = 66\n' },
        { title: 'Largest element', code: INC + r`int main(void) {
    int a[4] = {3, 9, 2, 7};
    int max = a[0];
    for (int i = 1; i < 4; i++)
        if (a[i] > max) max = a[i];
    printf("Max = %d\n", max);
    return 0;
}
`, expected: 'Max = 9\n' }],
      practice: { task: 'For {5, 1, 4, 2} print the smallest element (expected Min = 1).', starter: INC + r`int main(void) {
    int a[4] = {5, 1, 4, 2};
    /* TODO */
    return 0;
}
` } },
    { title: 'Strings',
      objectives: ['Describe a C string as a char array ending in `\\0`', 'Use `strlen`, `strcat` and `strcmp`'],
      theory: ['A string is a `char` array ended by a `\\0` byte; `"Synora"` needs 7 bytes.', 'Include `<string.h>`: `strlen` length, `strcat` append, `strcmp` returns 0 when equal.', 'Make sure the destination array is big enough before `strcat`.'],
      examples: [
        { title: 'Length and first character', code: INC + '#include <string.h>\n' + r`
int main(void) {
    char s[] = "Synora";
    printf("%zu\n", strlen(s));
    printf("%c\n", s[0]);
    return 0;
}
`, expected: '6\nS\n' },
        { title: 'strcat and strcmp', code: INC + '#include <string.h>\n' + r`
int main(void) {
    char a[20] = "Hello, ";
    strcat(a, "C");
    printf("%s\n", a);
    printf("%d\n", strcmp("apple", "apple") == 0);
    return 0;
}
`, expected: 'Hello, C\n1\n' }],
      practice: { task: 'Print the length of "programming" (expected 11).', starter: INC + '#include <string.h>\n' + r`
int main(void) {
    char word[] = "programming";
    /* TODO */
    return 0;
}
` } }] },

  { topic: 'Pointers', lessons: [
    { title: 'Pointer basics',
      objectives: ['Use `&` to take an address and `*` to dereference', 'Change a caller\'s variable through a pointer'],
      theory: ['`int *p = &x;` stores the address of `x`; `*p` is the value at that address.', 'Assigning through `*p` changes `x`.', 'Passing a pointer lets a function modify the caller\'s variable.'],
      examples: [
        { title: 'Dereference', code: INC + r`int main(void) {
    int x = 10;
    int *p = &x;
    *p = 25;
    printf("%d\n", x);
    return 0;
}
`, expected: '25\n' },
        { title: 'Swap', code: INC + r`void swap(int *a, int *b) {
    int t = *a;
    *a = *b;
    *b = t;
}

int main(void) {
    int a = 3, b = 9;
    swap(&a, &b);
    printf("%d %d\n", a, b);
    return 0;
}
`, expected: '9 3\n' }],
      practice: { task: 'Write void double_it(int *n) that doubles the value; call it on 21 and print 42.', starter: INC + r`/* TODO: void double_it(int *n) */

int main(void) {
    int n = 21;
    /* double_it(&n); */
    printf("%d\n", n);
    return 0;
}
` },
    },
    { title: 'Pointers and arrays',
      objectives: ['Relate an array name to a pointer to its first element', 'Pass an array and its length to a function'],
      theory: ['An array name used in an expression becomes a pointer to its first element.', '`*(p + i)` is the same as `p[i]`; adding 1 moves by one element.', 'A function receiving an array only gets a pointer, so pass the length too.'],
      examples: [
        { title: 'Pointer arithmetic', code: INC + r`int main(void) {
    int a[3] = {10, 20, 30};
    int *p = a;
    printf("%d %d\n", *p, *(p + 2));
    return 0;
}
`, expected: '10 30\n' },
        { title: 'Sum via a function', code: INC + r`int sum(const int *arr, int n) {
    int total = 0;
    for (int i = 0; i < n; i++) total += arr[i];
    return total;
}

int main(void) {
    int a[4] = {1, 2, 3, 4};
    printf("%d\n", sum(a, 4));
    return 0;
}
`, expected: '10\n' }],
      practice: { task: 'Write int count_even(const int *arr, int n) and print its result for {1, 2, 3, 4, 6} (expected 3).', starter: INC + r`/* TODO: int count_even(const int *arr, int n) */

int main(void) {
    int a[5] = {1, 2, 3, 4, 6};
    /* printf("%d\n", count_even(a, 5)); */
    return 0;
}
` } }] },

  { topic: 'Structures and Dynamic Memory', lessons: [
    { title: 'Structures',
      objectives: ['Define a `struct` and access members with `.`', 'Keep related records in an array of structs'],
      theory: ['`struct Student { int id; char name[20]; float marks; };` groups different types.', 'Access members with `.` (or `->` through a pointer).', 'Arrays of structs hold many records.'],
      examples: [
        { title: 'One record', code: INC + r`struct Student {
    int id;
    char name[20];
    float marks;
};

int main(void) {
    struct Student s = {1, "Asha", 88.5f};
    printf("%d %s %.1f\n", s.id, s.name, s.marks);
    return 0;
}
`, expected: '1 Asha 88.5\n' },
        { title: 'Average of records', code: INC + r`struct Student {
    char name[10];
    int marks;
};

int main(void) {
    struct Student c[3] = {{"A", 80}, {"B", 90}, {"C", 70}};
    int total = 0;
    for (int i = 0; i < 3; i++) total += c[i].marks;
    printf("Average: %.1f\n", total / 3.0);
    return 0;
}
`, expected: 'Average: 80.0\n' }],
      practice: { task: 'Define struct Point { int x; int y; }, create {3, 4} and print "(3, 4)".', starter: INC + r`/* TODO: struct Point */

int main(void) {
    /* TODO */
    return 0;
}
` } },
    { title: 'Dynamic memory: malloc, realloc, free',
      objectives: ['Allocate and release memory with `malloc` and `free`', 'Check allocation results and grow a block with `realloc`'],
      theory: ['`malloc(n * sizeof *p)` returns a pointer to heap memory or `NULL` on failure; always check.', 'Every successful allocation must be released with `free` exactly once.', '`realloc` resizes a block; store its result in a temporary so the original is not lost on failure.'],
      examples: [
        { title: 'malloc and free', code: INC + '#include <stdlib.h>\n' + r`
int main(void) {
    int *p = malloc(3 * sizeof *p);
    if (p == NULL) return 1;
    for (int i = 0; i < 3; i++) p[i] = i * i;
    for (int i = 0; i < 3; i++) printf("%d\n", p[i]);
    free(p);
    return 0;
}
`, expected: '0\n1\n4\n' },
        { title: 'Growing with realloc', code: INC + '#include <stdlib.h>\n' + r`
int main(void) {
    int *p = malloc(2 * sizeof *p);
    if (p == NULL) return 1;
    p[0] = 1;
    p[1] = 2;
    int *tmp = realloc(p, 4 * sizeof *p);
    if (tmp == NULL) {
        free(p);
        return 1;
    }
    p = tmp;
    p[2] = 3;
    p[3] = 4;
    printf("Sum = %d\n", p[0] + p[1] + p[2] + p[3]);
    free(p);
    return 0;
}
`, expected: 'Sum = 10\n' }],
      practice: { task: 'Allocate an array of 5 ints with malloc, store 1..5, print their sum (expected 15) and free it.', starter: INC + '#include <stdlib.h>\n' + r`
int main(void) {
    /* TODO: malloc, check NULL, fill, sum, free */
    return 0;
}
` } }] },
];

const fence = (code) => '```c\n' + code.replace(/\n$/, '') + '\n```';
const output = (text) => '```text\n' + text.replace(/\n$/, '') + '\n```';

/** Render one lesson to the Markdown stored in Lessons.ContentBody. */
export function renderLessonBody(lesson) {
  const parts = [`# ${lesson.title}`, '## Objectives', lesson.objectives.map((o) => `- ${o}`).join('\n'), '## Theory', lesson.theory.map((t) => `- ${t}`).join('\n'), ...(lesson.media ?? []), '## Worked examples'];
  lesson.examples.forEach((ex, i) => {
    parts.push(`### Example ${i + 1}: ${ex.title}`, fence(ex.code));
    if (ex.stdin !== undefined) parts.push('Input:', output(ex.stdin));
    parts.push('Expected output:', output(ex.expected));
  });
  parts.push('## Practice', lesson.practice.task, 'Starter code:', fence(lesson.practice.starter));
  return parts.join('\n\n');
}
