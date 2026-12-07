/**
 * Beginner C++ course (subject "C++ Programming"). Authored data; scripts/seed.js renders it into Topics/Lessons.
 * Every example has an `expected` stdout (optional `stdin`). Expected outputs were derived by hand and are
 * UNVERIFIED until `node scripts/verify-c-examples.js cpp` has run them against a Piston runner (g++ 10, default C++14,
 * so no C++17 features are used). Outputs avoid platform-dependent sizes.
 */
const r = String.raw;
const IO = '#include <iostream>\n';
const IOS = IO + '#include <string>\n';
const VEC = IO + '#include <vector>\n';

export const CPP_COURSE = [
  { topic: 'Getting Started with C++', lessons: [
    { title: 'Hello, C++ and the compile cycle',
      objectives: ['Write, compile and run a minimal C++ program', 'Use `std::cout`, `std::endl` and the `std::` prefix'],
      theory: ['C++ source (`.cpp`) is compiled to an executable: `g++ hello.cpp -o hello` then `./hello`.', 'Execution starts in `main`. `#include <iostream>` provides `std::cout` for output.', 'The `<<` operator sends values to `cout`; `std::endl` (or `"\\n"`) ends a line.', 'Library names live in the `std` namespace: write `std::cout`, or `using namespace std;` in small programs.'],
      examples: [
        { title: 'Hello, World', code: IO + r`
int main() {
    std::cout << "Hello, World!" << std::endl;
    return 0;
}
`, expected: 'Hello, World!\n' },
        { title: 'Chaining output', code: IO + r`
int main() {
    std::cout << "Total: " << 2 + 3 << "\n";
    std::cout << "Done" << std::endl;
    return 0;
}
`, expected: 'Total: 5\nDone\n' }],
      practice: { task: 'Print your name on the first line and your course on the second line using std::cout.', starter: IO + r`
int main() {
    std::cout << "Hello, Synora!" << std::endl;
    // Change the text, then add a second line for your course.
    return 0;
}
` } },
    { title: 'Input with cin and namespaces',
      objectives: ['Read values with `std::cin`', 'Use `using namespace std;` and understand its trade-off'],
      theory: ['`std::cin >> x;` reads a whitespace-separated value into `x`; the type of `x` decides how it is parsed.', '`using namespace std;` lets you drop the `std::` prefix; fine for teaching programs, avoided in headers.', 'Always read before you use the variable. Check the stream (`if (cin >> x)`) when input may be bad.'],
      examples: [
        { title: 'Read two numbers', stdin: '7 5\n', code: IO + r`
using namespace std;

int main() {
    int a, b;
    cin >> a >> b;
    cout << "Sum = " << a + b << endl;
    return 0;
}
`, expected: 'Sum = 12\n' },
        { title: 'Read a word and an age', stdin: 'Asha 19\n', code: IOS + r`
using namespace std;

int main() {
    string name;
    int age;
    cin >> name >> age;
    cout << name << " will be " << age + 1 << " next year" << endl;
    return 0;
}
`, expected: 'Asha will be 20 next year\n' }],
      practice: { task: 'Read two integers and print their product.', starter: IO + r`
using namespace std;

int main() {
    // TODO: read a and b, print a * b
    return 0;
}
` } }] },

  { topic: 'Types, Operators and Control Flow', lessons: [
    { title: 'Variables, types and auto',
      objectives: ['Declare `int`, `double`, `char`, `bool` and `string` variables', 'Use `auto` and understand integer vs floating-point division'],
      theory: ['Common types: `int`, `double`, `char`, `bool` (`true`/`false`), `std::string`.', 'Integer division truncates: `7 / 2` is `3`; use `7.0 / 2` for `3.5`.', '`auto x = 5;` lets the compiler deduce the type from the initialiser.', '`cout` prints `bool` as `1`/`0` unless you use `std::boolalpha`.'],
      examples: [
        { title: 'Basic types', code: IOS + r`
using namespace std;

int main() {
    int age = 20;
    double gpa = 8.5;
    char grade = 'A';
    bool passed = true;
    string name = "Ravi";
    cout << name << " " << age << " " << gpa << " " << grade << " " << passed << endl;
    return 0;
}
`, expected: 'Ravi 20 8.5 A 1\n' },
        { title: 'Division and auto', code: IO + r`
using namespace std;

int main() {
    auto a = 7 / 2;
    auto b = 7.0 / 2;
    cout << a << " " << b << endl;
    cout << boolalpha << (a < b) << endl;
    return 0;
}
`, expected: '3 3.5\ntrue\n' }],
      practice: { task: 'Store 17 and 4 in two ints. Print their integer quotient, remainder and the true (decimal) quotient as 4.25.', starter: IO + r`
using namespace std;

int main() {
    int a = 17, b = 4;
    // TODO: a / b, a % b, and the decimal quotient
    return 0;
}
` } },
    { title: 'Decisions and loops',
      objectives: ['Use `if`/`else` and `switch`', 'Use `for`, `while` and range-based `for` loops'],
      theory: ['`if (cond) { ... } else { ... }` chooses a branch; `&&`, `||`, `!` combine conditions.', '`for (int i = 0; i < n; i++)` repeats a counted loop; `while` repeats while a condition holds.', 'Range-based for: `for (int x : values)` visits every element of an array or container.'],
      examples: [
        { title: 'Even or odd', code: IO + r`
using namespace std;

int main() {
    for (int i = 1; i <= 4; i++) {
        if (i % 2 == 0) cout << i << " is even" << endl;
        else cout << i << " is odd" << endl;
    }
    return 0;
}
`, expected: '1 is odd\n2 is even\n3 is odd\n4 is even\n' },
        { title: 'while and range-for', code: IO + r`
using namespace std;

int main() {
    int n = 3;
    while (n > 0) {
        cout << n << " ";
        n--;
    }
    cout << "Go" << endl;
    int marks[] = {40, 55, 70};
    int total = 0;
    for (int m : marks) total += m;
    cout << "Total = " << total << endl;
    return 0;
}
`, expected: '3 2 1 Go\nTotal = 165\n' }],
      practice: { task: 'Print the sum of the integers from 1 to 10 (expected 55) using a loop.', starter: IO + r`
using namespace std;

int main() {
    // TODO
    return 0;
}
` } }] },

  { topic: 'Functions and References', lessons: [
    { title: 'Functions, default arguments and overloading',
      objectives: ['Define and call functions with parameters and return values', 'Use default arguments and overload a function name'],
      theory: ['A function has a return type, a name and parameters; declare it before use (a prototype) or define it above `main`.', 'Default arguments fill in trailing parameters: `int power(int base, int exp = 2)`.', 'Overloading: the same name with different parameter types; the compiler picks the best match.'],
      examples: [
        { title: 'Default argument', code: IO + r`
using namespace std;

int power(int base, int exp = 2) {
    int result = 1;
    for (int i = 0; i < exp; i++) result *= base;
    return result;
}

int main() {
    cout << power(5) << endl;
    cout << power(2, 10) << endl;
    return 0;
}
`, expected: '25\n1024\n' },
        { title: 'Overloaded functions', code: IOS + r`
using namespace std;

void show(int x) { cout << "int: " << x << endl; }
void show(double x) { cout << "double: " << x << endl; }
void show(const string& s) { cout << "string: " << s << endl; }

int main() {
    show(3);
    show(2.5);
    show("hi");
    return 0;
}
`, expected: 'int: 3\ndouble: 2.5\nstring: hi\n' }],
      practice: { task: 'Write two overloads of maxOf: one for two ints, one for two doubles. Call each and print the results (use 3, 9 and 2.5, 1.5).', starter: IO + r`
using namespace std;

// TODO: int maxOf(int, int) and double maxOf(double, double)

int main() {
    return 0;
}
` } },
    { title: 'References and const',
      objectives: ['Create and use reference variables', 'Pass arguments by reference and by `const` reference'],
      theory: ['A reference is another name for an existing variable: `int& r = x;`. It must be initialised and cannot be re-seated.', 'Pass by value copies the argument; pass by reference (`void f(int& x)`) lets the function change the caller\'s variable.', '`const T&` avoids a copy for large objects while forbidding changes. Prefer it for strings and containers.'],
      examples: [
        { title: 'Reference as an alias', code: IO + r`
using namespace std;

int main() {
    int x = 10;
    int& r = x;
    r = 25;
    cout << "x = " << x << ", r = " << r << endl;
    return 0;
}
`, expected: 'x = 25, r = 25\n' },
        { title: 'Swap by reference', code: IO + r`
using namespace std;

void swapInts(int& a, int& b) {
    int tmp = a;
    a = b;
    b = tmp;
}

int main() {
    int p = 1, q = 2;
    swapInts(p, q);
    cout << p << " " << q << endl;
    return 0;
}
`, expected: '2 1\n' }],
      practice: { task: 'Write void addTen(int& n) that adds 10 to n. Start with 5 and print the result (15).', starter: IO + r`
using namespace std;

// TODO: addTen

int main() {
    int n = 5;
    return 0;
}
` } }] },

  { topic: 'Pointers and Dynamic Memory', lessons: [
    { title: 'Pointers and new/delete',
      objectives: ['Declare pointers, take addresses and dereference', 'Allocate and free memory with `new` and `delete`'],
      theory: ['`int* p = &x;` stores the address of `x`; `*p` reads or writes the value there.', 'Use `nullptr` for "points to nothing". Never dereference it.', '`new int(5)` allocates one int on the heap; `new int[n]` allocates an array. Free with `delete` / `delete[]` exactly once.', 'Forgetting `delete` leaks memory; deleting twice is undefined behaviour.'],
      examples: [
        { title: 'Pointer basics', code: IO + r`
using namespace std;

int main() {
    int x = 8;
    int* p = &x;
    *p = *p + 2;
    cout << x << " " << *p << endl;
    return 0;
}
`, expected: '10 10\n' },
        { title: 'new[] and delete[]', code: IO + r`
using namespace std;

int main() {
    int n = 4;
    int* a = new int[n];
    for (int i = 0; i < n; i++) a[i] = (i + 1) * 10;
    int sum = 0;
    for (int i = 0; i < n; i++) sum += a[i];
    cout << "Sum = " << sum << endl;
    delete[] a;
    return 0;
}
`, expected: 'Sum = 100\n' }],
      practice: { task: 'Allocate one int with new, store 42, print it through the pointer, then delete it.', starter: IO + r`
using namespace std;

int main() {
    // TODO
    return 0;
}
` } },
    { title: 'Smart pointers',
      objectives: ['Own heap objects with `std::unique_ptr`', 'Explain why smart pointers prevent leaks'],
      theory: ['`#include <memory>`. `std::unique_ptr<T>` owns one heap object and deletes it automatically when it goes out of scope.', 'Create with `std::make_unique<T>(args)` (C++14). A `unique_ptr` cannot be copied, only moved with `std::move`.', '`std::shared_ptr<T>` allows several owners; `use_count()` reports how many.', 'Prefer smart pointers to raw `new`/`delete`.'],
      examples: [
        { title: 'unique_ptr', code: IO + '#include <memory>\n' + r`
using namespace std;

int main() {
    unique_ptr<int> p = make_unique<int>(7);
    *p += 3;
    cout << *p << endl;
    return 0;
}
`, expected: '10\n' },
        { title: 'shared_ptr count', code: IO + '#include <memory>\n' + r`
using namespace std;

int main() {
    shared_ptr<int> a = make_shared<int>(5);
    cout << a.use_count() << endl;
    {
        shared_ptr<int> b = a;
        cout << a.use_count() << endl;
    }
    cout << a.use_count() << endl;
    return 0;
}
`, expected: '1\n2\n1\n' }],
      practice: { task: 'Create a unique_ptr<int> holding 99 and print it. No delete needed.', starter: IO + '#include <memory>\n' + r`
using namespace std;

int main() {
    // TODO
    return 0;
}
` } }] },

  { topic: 'Classes and Objects', lessons: [
    { title: 'Defining a class',
      objectives: ['Define a class with private data and public member functions', 'Create objects and call their methods'],
      theory: ['A `class` bundles data (members) and behaviour (member functions). Members are `private` by default.', 'Make data `private` and expose `public` methods: this is encapsulation.', 'Mark methods that do not modify the object `const`: `int balance() const`.', 'Create an object with `Account a;` and call `a.deposit(50);`.'],
      examples: [
        { title: 'A simple Account', code: IO + r`
using namespace std;

class Account {
    int balance_ = 0;
public:
    void deposit(int amount) { balance_ += amount; }
    int balance() const { return balance_; }
};

int main() {
    Account a;
    a.deposit(100);
    a.deposit(50);
    cout << "Balance: " << a.balance() << endl;
    return 0;
}
`, expected: 'Balance: 150\n' },
        { title: 'Guarding the invariant', code: IO + r`
using namespace std;

class Account {
    int balance_ = 0;
public:
    bool withdraw(int amount) {
        if (amount > balance_) return false;
        balance_ -= amount;
        return true;
    }
    void deposit(int amount) { balance_ += amount; }
    int balance() const { return balance_; }
};

int main() {
    Account a;
    a.deposit(80);
    cout << a.withdraw(30) << " " << a.withdraw(100) << endl;
    cout << a.balance() << endl;
    return 0;
}
`, expected: '1 0\n50\n' }],
      practice: { task: 'Write a class Counter with increment() and value() const. Increment three times and print the value (3).', starter: IO + r`
using namespace std;

// TODO: class Counter

int main() {
    return 0;
}
` } },
    { title: 'Constructors and destructors',
      objectives: ['Initialise objects with constructors and initialiser lists', 'Explain when destructors run'],
      theory: ['A constructor has the class name, no return type, and runs when an object is created.', 'Prefer the initialiser list: `Point(int x, int y) : x_(x), y_(y) {}`.', 'The destructor `~Name()` runs when the object goes out of scope; use it to release resources (RAII).', 'Objects in a scope are destroyed in reverse order of construction.'],
      examples: [
        { title: 'Constructor with initialiser list', code: IOS + r`
using namespace std;

class Student {
    string name_;
    int marks_;
public:
    Student(const string& name, int marks) : name_(name), marks_(marks) {}
    void print() const { cout << name_ << ": " << marks_ << endl; }
};

int main() {
    Student s("Meera", 88);
    s.print();
    return 0;
}
`, expected: 'Meera: 88\n' },
        { title: 'Lifetime and destructors', code: IOS + r`
using namespace std;

class Tracer {
    string name_;
public:
    explicit Tracer(const string& name) : name_(name) { cout << "create " << name_ << endl; }
    ~Tracer() { cout << "destroy " << name_ << endl; }
};

int main() {
    Tracer a("A");
    {
        Tracer b("B");
    }
    Tracer c("C");
    cout << "end of main" << endl;
    return 0;
}
`, expected: 'create A\ncreate B\ndestroy B\ncreate C\nend of main\ndestroy C\ndestroy A\n' }],
      practice: { task: 'Write class Rectangle(w, h) with a constructor and area() const. Print the area of a 4 by 5 rectangle (20).', starter: IO + r`
using namespace std;

// TODO: class Rectangle

int main() {
    return 0;
}
` } }] },

  { topic: 'Inheritance and Polymorphism', lessons: [
    { title: 'Inheritance',
      objectives: ['Derive a class from a base class', 'Call base-class constructors and members'],
      theory: ['`class Dog : public Animal` makes `Dog` inherit the public interface of `Animal` ("is-a").', 'The derived constructor calls the base constructor in its initialiser list: `Dog(string n) : Animal(n) {}`.', '`protected` members are visible to derived classes but not to outside code.', 'A derived class can add members and redefine behaviour.'],
      examples: [
        { title: 'Base and derived', code: IOS + r`
using namespace std;

class Animal {
protected:
    string name_;
public:
    explicit Animal(const string& n) : name_(n) {}
    void eat() const { cout << name_ << " eats" << endl; }
};

class Dog : public Animal {
public:
    explicit Dog(const string& n) : Animal(n) {}
    void bark() const { cout << name_ << " barks" << endl; }
};

int main() {
    Dog d("Rex");
    d.eat();
    d.bark();
    return 0;
}
`, expected: 'Rex eats\nRex barks\n' },
        { title: 'Construction order', code: IO + r`
using namespace std;

class Base {
public:
    Base() { cout << "Base ctor" << endl; }
    ~Base() { cout << "Base dtor" << endl; }
};

class Derived : public Base {
public:
    Derived() { cout << "Derived ctor" << endl; }
    ~Derived() { cout << "Derived dtor" << endl; }
};

int main() {
    Derived d;
    return 0;
}
`, expected: 'Base ctor\nDerived ctor\nDerived dtor\nBase dtor\n' }],
      practice: { task: 'Create class Vehicle with a method describe() printing "Vehicle", and class Car deriving from it with honk() printing "Beep". Call both on a Car.', starter: IO + r`
using namespace std;

// TODO: Vehicle and Car

int main() {
    return 0;
}
` } },
    { title: 'Virtual functions and polymorphism',
      objectives: ['Override a `virtual` function in a derived class', 'Call derived behaviour through a base reference or pointer'],
      theory: ['Declare a function `virtual` in the base and mark overrides with `override`.', 'Calling through a base reference or pointer picks the derived version at run time (polymorphism).', 'A base class with virtual functions needs a `virtual` destructor so deleting through a base pointer is safe.', 'An abstract class has a pure virtual function: `virtual double area() const = 0;` and cannot be instantiated.'],
      examples: [
        { title: 'Overriding speak()', code: IO + r`
using namespace std;

class Animal {
public:
    virtual void speak() const { cout << "..." << endl; }
    virtual ~Animal() {}
};

class Cat : public Animal {
public:
    void speak() const override { cout << "Meow" << endl; }
};

class Cow : public Animal {
public:
    void speak() const override { cout << "Moo" << endl; }
};

void talk(const Animal& a) { a.speak(); }

int main() {
    Cat c;
    Cow w;
    Animal generic;
    talk(c);
    talk(w);
    talk(generic);
    return 0;
}
`, expected: 'Meow\nMoo\n...\n' },
        { title: 'Abstract Shape', code: IO + '#include <memory>\n#include <vector>\n' + r`
using namespace std;

class Shape {
public:
    virtual double area() const = 0;
    virtual ~Shape() {}
};

class Square : public Shape {
    double s_;
public:
    explicit Square(double s) : s_(s) {}
    double area() const override { return s_ * s_; }
};

class Rect : public Shape {
    double w_, h_;
public:
    Rect(double w, double h) : w_(w), h_(h) {}
    double area() const override { return w_ * h_; }
};

int main() {
    vector<unique_ptr<Shape>> shapes;
    shapes.push_back(make_unique<Square>(3));
    shapes.push_back(make_unique<Rect>(2, 4.5));
    double total = 0;
    for (const auto& s : shapes) total += s->area();
    cout << "Total area = " << total << endl;
    return 0;
}
`, expected: 'Total area = 18\n' }],
      practice: { task: 'Make an abstract class Employee with pure virtual pay() const; derive Manager (pay 5000) and Intern (pay 1000). Print each through an Employee reference.', starter: IO + r`
using namespace std;

// TODO: Employee, Manager, Intern

int main() {
    return 0;
}
` } }] },

  { topic: 'STL Containers and Algorithms', lessons: [
    { title: 'vector and algorithms',
      objectives: ['Store and traverse values in `std::vector`', 'Use `sort`, `reverse` and `accumulate`'],
      theory: ['`std::vector<T>` is a resizable array: `push_back`, `size()`, indexing with `[]`, `back()`, `empty()`.', '`#include <algorithm>` provides `sort(v.begin(), v.end())` and `reverse`; `#include <numeric>` provides `accumulate`.', 'Iterate with `for (int x : v)` or `for (auto& x : v)` to modify elements.', 'Pass vectors by `const&` to avoid copies.'],
      examples: [
        { title: 'push_back and sum', code: VEC + '#include <numeric>\n' + r`
using namespace std;

int main() {
    vector<int> v;
    for (int i = 1; i <= 5; i++) v.push_back(i * i);
    cout << "size " << v.size() << endl;
    cout << "sum " << accumulate(v.begin(), v.end(), 0) << endl;
    cout << "last " << v.back() << endl;
    return 0;
}
`, expected: 'size 5\nsum 55\nlast 25\n' },
        { title: 'sort and reverse', code: VEC + '#include <algorithm>\n' + r`
using namespace std;

int main() {
    vector<int> v = {42, 7, 19, 3};
    sort(v.begin(), v.end());
    for (int x : v) cout << x << " ";
    cout << endl;
    reverse(v.begin(), v.end());
    for (int x : v) cout << x << " ";
    cout << endl;
    return 0;
}
`, expected: '3 7 19 42 \n42 19 7 3 \n' }],
      practice: { task: 'Put 5, 2, 9, 1 in a vector, sort it ascending and print the values separated by spaces.', starter: VEC + '#include <algorithm>\n' + r`
using namespace std;

int main() {
    // TODO
    return 0;
}
` } },
    { title: 'map and set',
      objectives: ['Use `std::map` for key/value lookup', 'Use `std::set` to keep unique sorted values'],
      theory: ['`std::map<K,V>` stores key/value pairs sorted by key; `m[key]` inserts a default value if the key is missing.', 'Iterate with `for (const auto& kv : m)`; `kv.first` is the key, `kv.second` the value.', '`std::set<T>` keeps unique values in sorted order; `insert` ignores duplicates.', '`m.count(key)` tells whether a key exists.'],
      examples: [
        { title: 'Word frequency', code: IOS + '#include <map>\n' + r`
using namespace std;

int main() {
    map<string, int> freq;
    string words[] = {"to", "be", "or", "not", "to", "be"};
    for (const string& w : words) freq[w]++;
    for (const auto& kv : freq) cout << kv.first << " " << kv.second << endl;
    return 0;
}
`, expected: 'be 2\nnot 1\nor 1\nto 2\n' },
        { title: 'Unique sorted values', code: IO + '#include <set>\n' + r`
using namespace std;

int main() {
    set<int> s;
    int values[] = {5, 1, 5, 3, 1, 9};
    for (int v : values) s.insert(v);
    cout << s.size() << ":";
    for (int v : s) cout << " " << v;
    cout << endl;
    cout << s.count(3) << " " << s.count(4) << endl;
    return 0;
}
`, expected: '4: 1 3 5 9\n1 0\n' }],
      practice: { task: 'Use a map<string,int> of marks with "Ann"=80 and "Bob"=65. Print each name and mark in key order.', starter: IOS + '#include <map>\n' + r`
using namespace std;

int main() {
    // TODO
    return 0;
}
` } }] },

  { topic: 'Templates and Operator Overloading', lessons: [
    { title: 'Function and class templates',
      objectives: ['Write a function template', 'Write a simple class template'],
      theory: ['`template <typename T>` makes a function or class generic over a type `T`.', 'The compiler generates a version for each type used: `maxOf(3, 9)` uses `T = int`.', 'Both arguments must deduce the same `T`, or you must write `maxOf<double>(3, 9.5)`.', 'The STL containers (`vector<T>`, `map<K,V>`) are class templates.'],
      examples: [
        { title: 'Function template', code: IOS + r`
using namespace std;

template <typename T>
T maxOf(T a, T b) { return a > b ? a : b; }

int main() {
    cout << maxOf(3, 9) << endl;
    cout << maxOf(2.5, 1.5) << endl;
    cout << maxOf<string>("apple", "pear") << endl;
    return 0;
}
`, expected: '9\n2.5\npear\n' },
        { title: 'Class template', code: IO + r`
using namespace std;

template <typename T>
class Box {
    T value_;
public:
    explicit Box(T v) : value_(v) {}
    T get() const { return value_; }
    void set(T v) { value_ = v; }
};

int main() {
    Box<int> a(10);
    Box<double> b(1.5);
    a.set(a.get() + 5);
    cout << a.get() << " " << b.get() << endl;
    return 0;
}
`, expected: '15 1.5\n' }],
      practice: { task: 'Write a template T square(T x). Print square(7) and square(1.5) (49 and 2.25).', starter: IO + r`
using namespace std;

// TODO: template square

int main() {
    return 0;
}
` } },
    { title: 'Operator overloading',
      objectives: ['Overload `+` and `==` for a class', 'Overload `<<` to print an object'],
      theory: ['An operator is a function named `operator+` etc.; overload it so your class works with natural syntax.', 'Member form: `Point operator+(const Point& o) const`.', 'Stream output is a free function: `ostream& operator<<(ostream& os, const Point& p)`; return `os` so calls chain.', 'Overload only when the meaning is obvious; do not surprise the reader.'],
      examples: [
        { title: 'Point with + and ==', code: IO + r`
using namespace std;

class Point {
public:
    int x, y;
    Point(int x, int y) : x(x), y(y) {}
    Point operator+(const Point& o) const { return Point(x + o.x, y + o.y); }
    bool operator==(const Point& o) const { return x == o.x && y == o.y; }
};

int main() {
    Point a(1, 2), b(3, 4);
    Point c = a + b;
    cout << c.x << "," << c.y << endl;
    cout << (c == Point(4, 6)) << (a == b) << endl;
    return 0;
}
`, expected: '4,6\n10\n' },
        { title: 'Printing with <<', code: IO + r`
using namespace std;

class Fraction {
    int n_, d_;
public:
    Fraction(int n, int d) : n_(n), d_(d) {}
    friend ostream& operator<<(ostream& os, const Fraction& f) {
        return os << f.n_ << "/" << f.d_;
    }
};

int main() {
    Fraction f(3, 4);
    cout << "f = " << f << endl;
    return 0;
}
`, expected: 'f = 3/4\n' }],
      practice: { task: 'Add operator- to a Point class (x and y public). Print (5,7) - (2,3) as 3,4.', starter: IO + r`
using namespace std;

class Point {
public:
    int x, y;
    Point(int x, int y) : x(x), y(y) {}
    // TODO: operator-
};

int main() {
    return 0;
}
` } }] },

  { topic: 'Strings, Streams and Exceptions', lessons: [
    { title: 'std::string and string streams',
      objectives: ['Use common `std::string` operations', 'Convert between text and numbers with `stringstream`'],
      theory: ['`std::string` supports `+` to join, `size()`, `[]`, `substr(pos, len)` and `find(text)` (returns `string::npos` if absent).', 'Compare strings with `==` and `<`.', '`#include <sstream>`: a `stringstream` lets you write values with `<<` and read them back with `>>`.', '`std::to_string(n)` and `std::stoi(s)` convert between ints and strings.'],
      examples: [
        { title: 'String operations', code: IOS + r`
using namespace std;

int main() {
    string s = "Hello";
    s += ", C++";
    cout << s << " (" << s.size() << ")" << endl;
    cout << s.substr(7, 3) << endl;
    cout << s.find("C++") << endl;
    cout << (s.find("Java") == string::npos) << endl;
    return 0;
}
`, expected: 'Hello, C++ (10)\nC++\n7\n1\n' },
        { title: 'Streams and conversion', code: IOS + '#include <sstream>\n' + r`
using namespace std;

int main() {
    stringstream ss("12 30 8");
    int a, b, c;
    ss >> a >> b >> c;
    cout << a + b + c << endl;
    string text = "n=" + to_string(a * 2);
    cout << text << endl;
    cout << stoi("250") + 1 << endl;
    return 0;
}
`, expected: '50\nn=24\n251\n' }],
      practice: { task: 'Read one word with cin and print it twice joined by a dash, e.g. input "go" prints go-go.', starter: IOS + r`
using namespace std;

int main() {
    // TODO
    return 0;
}
` } },
    { title: 'Exceptions',
      objectives: ['Throw and catch exceptions with `try`/`catch`', 'Use standard exception types'],
      theory: ['`throw` signals an error; the nearest matching `catch` handles it and the stack unwinds, running destructors.', 'Catch standard exceptions by const reference: `catch (const std::exception& e)` and read `e.what()`.', '`#include <stdexcept>` gives `runtime_error`, `invalid_argument`, `out_of_range`.', '`vector::at(i)` throws `out_of_range` on a bad index, while `v[i]` does not check.'],
      examples: [
        { title: 'throw and catch', code: IO + '#include <stdexcept>\n' + r`
using namespace std;

int divide(int a, int b) {
    if (b == 0) throw runtime_error("divide by zero");
    return a / b;
}

int main() {
    try {
        cout << divide(10, 2) << endl;
        cout << divide(1, 0) << endl;
        cout << "not reached" << endl;
    } catch (const exception& e) {
        cout << "error: " << e.what() << endl;
    }
    cout << "done" << endl;
    return 0;
}
`, expected: '5\nerror: divide by zero\ndone\n' },
        { title: 'Checked vector access', code: VEC + '#include <stdexcept>\n' + r`
using namespace std;

int main() {
    vector<int> v = {1, 2, 3};
    try {
        cout << v.at(1) << endl;
        cout << v.at(10) << endl;
    } catch (const out_of_range&) {
        cout << "index out of range" << endl;
    }
    return 0;
}
`, expected: '2\nindex out of range\n' }],
      practice: { task: 'Write int checkPositive(int n) that throws invalid_argument when n < 0, else returns n. Call it with 5 (print it) and -1 (catch and print "negative").', starter: IO + '#include <stdexcept>\n' + r`
using namespace std;

// TODO: checkPositive

int main() {
    return 0;
}
` } }] },
];

const fence = (code) => '```cpp\n' + code.replace(/\n$/, '') + '\n```';
const output = (text) => '```text\n' + text.replace(/\n$/, '') + '\n```';

/** Render one lesson to the Markdown stored in Lessons.ContentBody. */
export function renderCppLessonBody(lesson) {
  const parts = [`# ${lesson.title}`, '## Objectives', lesson.objectives.map((o) => `- ${o}`).join('\n'), '## Theory', lesson.theory.map((t) => `- ${t}`).join('\n'), '## Worked examples'];
  lesson.examples.forEach((ex, i) => {
    parts.push(`### Example ${i + 1}: ${ex.title}`, fence(ex.code));
    if (ex.stdin !== undefined) parts.push('Input:', output(ex.stdin));
    parts.push('Expected output:', output(ex.expected));
  });
  parts.push('## Practice', lesson.practice.task, 'Starter code:', fence(lesson.practice.starter));
  return parts.join('\n\n');
}
