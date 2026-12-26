import type { Rec } from "../../../src/contracts/records.ts";

// IDs survive topic edits and reordering. Retired IDs must never be reused.
type Lesson = [
  id: string,
  title: string,
  question: string,
  answer: string,
  exercise: string,
];
const modules: [string, Lesson[]][] = [
  [
    "01 · Operating systems",
    [
      [
        "os1",
        "Processes and threads",
        "What do two threads share, and what belongs to each thread?",
        "A process owns an address space and resources such as open files. Threads share that address space but have separate stacks, registers and instruction pointers. Node workers normally have separate JavaScript heaps within the process.",
        "Draw Node running checkpoint and Git as its child. Label PIDs and stacks. Explain what changes if a worker thread replaces Git.",
      ],
      [
        "os2",
        "CPU scheduling and context switches",
        "How can four runnable threads make progress on one core?",
        "The scheduler chooses a runnable thread. A context switch saves execution state and restores another thread’s state. Switching costs CPU time and can disrupt caches. Only one thread runs at a time on a single hardware execution context.",
        "Sketch a timeline for four 6 ms jobs with a 2 ms time slice. Add 0.1 ms per switch and calculate the overhead.",
      ],
      [
        "os3",
        "System calls and user mode",
        "How does an application ask the kernel to open a file?",
        "The runtime calls an operating system interface. The kernel checks the path and permissions and returns a handle or an error. Entering kernel mode does not necessarily switch to another thread.",
        "Trace reading CHECKPOINT.md from JavaScript through open, read and close. Describe how you would handle a missing file.",
      ],
      [
        "os4",
        "Child processes and synchronous waits",
        "Why can a separate Git process still block Node?",
        "spawnSync waits for the child before returning to JavaScript. The child runs independently, but the caller cannot process other callbacks while waiting. spawn lets the caller continue and reports output and completion later.",
        "Compare spawn and spawnSync with git status in a scratch script. Predict the ordering of output and handle a nonzero exit code.",
      ],
    ],
  ],
  [
    "02 · Memory management",
    [
      [
        "mem1",
        "Thread stacks and stack frames",
        "How does a nested call know where to return?",
        "Each active call needs execution state such as a return point and local values. Conceptually, the newest frame leaves first. Each thread has its own stack. Deep synchronous recursion can exhaust it even when heap space remains.",
        "Draw handleRide → validateRide → checkDistance. Cross out frames in return order and explain what happens if checkDistance calls itself without a base case.",
      ],
      [
        "mem2",
        "Heap memory, pointers and references",
        "How can a function’s data outlive the function call?",
        "Objects can remain reachable on the managed heap after a call returns. A closure can retain access to them. JavaScript references do not expose raw addresses. The allocation heap is distinct from a priority queue’s heap data structure.",
        "Write a function returning a closure that reads ride.km. Change the same object through a second reference. Predict the next read and draw the references.",
      ],
      [
        "mem3",
        "Virtual memory and paging",
        "Why can a process reserve more memory than it currently occupies in RAM?",
        "The OS maps virtual pages to physical storage. Reserved ranges need not all be resident. A page fault may establish a mapping or fetch data. Resident size measures pages currently in RAM and may include shared pages.",
        "Sketch two processes using the same virtual address for different data. Explain why summing their resident sizes can count shared pages twice.",
      ],
      [
        "mem4",
        "Garbage collection and retention",
        "How can a garbage-collected application leak memory?",
        "A collector can reclaim unreachable objects. A global map, listener or timer can keep obsolete objects reachable. Collection timing varies, and process memory also includes stacks, native allocations and buffers.",
        "Draw a cache retaining every finished request. Design an eviction rule and describe how two heap snapshots would verify it.",
      ],
    ],
  ],
  [
    "03 · Concurrency",
    [
      [
        "con1",
        "Concurrency, parallelism and workers",
        "When would you use async I/O, worker threads or multiple processes?",
        "Concurrency allows overlapping progress. Parallelism requires simultaneous execution. Use async I/O for waiting, a bounded worker pool for expensive JavaScript, and processes for independent executables or stronger isolation.",
        "Assign a PostgreSQL query, a CPU-heavy report and a Git command to execution mechanisms. Explain the trade-off under a half-CPU limit.",
      ],
      [
        "con2",
        "Mutexes and critical sections",
        "Why can two increments lose an update?",
        "Two callers can read the same value and both store the same incremented result. A mutex serializes a critical section for participants sharing the lock. A database-side atomic update also works across app processes.",
        "Interleave two increments from 7 to show a final 8. Rewrite the operation as one SQL update and explain why a process-local lock is insufficient across replicas.",
      ],
      [
        "con3",
        "Semaphores and bounded concurrency",
        "How can a service allow three concurrent jobs without starting all queued jobs?",
        "A counting semaphore grants a bounded number of permits. Each job acquires one and releases it even on failure. A queue limit or timeout also bounds the waiting work.",
        "Trace five jobs competing for three permits. Fail the second job and show where a finally block prevents starvation.",
      ],
      [
        "con4",
        "Deadlocks and lock ordering",
        "How could two transactions wait forever for one another?",
        "One transaction holds A while waiting for B, and the other holds B while waiting for A. Consistent lock ordering prevents that cycle. A database may abort a victim, so retry the entire transaction safely.",
        "Draw the wait graph for two meal swaps. Rewrite both to lock the lower ID first and explain how to handle an aborted transaction.",
      ],
    ],
  ],
  [
    "04 · Networking",
    [
      [
        "net1",
        "File descriptors and sockets",
        "How can one listening port serve two phones?",
        "On Linux a descriptor is a process-local integer referring to an open resource. Accepting connections yields separate connected sockets while the listening socket remains open. Multiple requests can reuse one connection.",
        "Draw the listener, two accepted sockets and a database socket. Explain how a descriptor leak differs from a heap leak.",
      ],
      [
        "net2",
        "IP and TCP",
        "What does TCP guarantee when a message crosses an IP network?",
        "IP routes packets. TCP presents an ordered byte stream with retransmission and flow control. It does not preserve application message boundaries or confirm that a database write committed.",
        "Split two messages across three reads. Design a length-prefixed decoder and explain why a single read cannot be assumed to contain a full message.",
      ],
      [
        "net3",
        "DNS and connection setup",
        "What happens between entering a hostname and opening a connection?",
        "A resolver may answer from cache or query DNS for addresses. The client selects an address and connects to a port. DNS success alone tells you nothing about whether the application is healthy.",
        "Draw a cold lookup for a private NAS name and a cached lookup. Describe how to distinguish resolution failure from a refused connection.",
      ],
      [
        "net4",
        "HTTP and TLS",
        "What does HTTPS do before a browser sends a private request?",
        "In a typical new HTTPS connection over TCP, TLS authenticates the server and establishes protected communication. HTTP carries the method, path, headers and body. The app still checks the caller’s session and permissions.",
        "Draw browser → HTTPS proxy → app. Mark where TLS ends and which component checks household membership. Explain how connection reuse changes the next request.",
      ],
    ],
  ],
  [
    "05 · Node.js internals",
    [
      [
        "node1",
        "V8, libuv and epoll",
        "Who waits for a PostgreSQL response while JavaScript handles another request?",
        "V8 executes JavaScript. On Linux, libuv uses OS readiness mechanisms such as epoll for sockets. When bytes are available the driver can read and decode them, then resolve the query promise.",
        "Trace the ride and grocery requests from two sockets through their database queries. Make the second request finish first.",
      ],
      [
        "node2",
        "Event loop phases and timers",
        "Why can a zero-delay timer run late?",
        "A timer threshold makes a callback eligible. Running JavaScript must yield. The poll phase handles I/O, and the check phase runs setImmediate callbacks. Timing and calling context affect which callback is ready first.",
        "Schedule a timer before a short synchronous calculation. Measure its delay. Explain why the same calculation in a request handler affects both phones.",
      ],
      [
        "node3",
        "Promises, await and microtasks",
        "What happens to the call stack and local state at await?",
        "The async function suspends and yields control. State needed later remains available to its continuation. Once the promise settles, the continuation runs as a microtask after current synchronous work yields, even for an already fulfilled promise.",
        "Write an async function that prints A, awaits Promise.resolve() and prints B. Call it and immediately print C. Predict A, C, B and explain each transition.",
      ],
      [
        "node4",
        "libuv pool and JavaScript workers",
        "Why does increasing the libuv pool size fail to speed up a JavaScript loop?",
        "The pool handles certain native tasks such as filesystem work. Ordinary JavaScript keeps running on its executing thread. Worker threads run JavaScript in separate isolates and communicate through messages or explicit shared memory.",
        "Compare reading a file, waiting for a socket and computing a report. Label the execution resource each uses and estimate the cost of transferring report data.",
      ],
    ],
  ],
  [
    "06 · Databases",
    [
      [
        "db1",
        "Indexes and B-trees",
        "Why might an index on owner and date help a weekly report?",
        "An ordered B-tree can locate an owner’s range and scan matching dates. Column order matters. Indexes consume storage and add maintenance work on writes. A scan can still be cheaper for a small table.",
        "Sketch keys for two owners across a month. Compare (owner, day) with (day, owner) for one owner’s week and describe what EXPLAIN would show.",
      ],
      [
        "db2",
        "Transactions and atomicity",
        "What must happen if a meal swap fails halfway?",
        "Both removing the old dish and adding its replacement should commit together. A transaction or single atomic statement can prevent partial state. Validate invariants and roll back failed work.",
        "Write pseudocode for a swap. Inject failure after removing the old dish and specify what each phone should see.",
      ],
      [
        "db3",
        "Isolation, locking and revisions",
        "How can two editors avoid silently overwriting each other?",
        "A conditional update checks the revision read by the editor. A mismatch signals a conflict. Row locks serialize competing writes, while isolation determines what transactions observe. A stale form can outlive a database transaction.",
        "Start two drafts at revision 7. Save one, then trace the other through conflict detection, reload and explicit confirmation.",
      ],
      [
        "db4",
        "Connection pooling and queueing",
        "What happens to the fifth query when all four pool connections are busy?",
        "The caller waits for a connection or reaches a timeout. Other JavaScript can continue. Pool size limits active connections rather than connected users. More connections can increase CPU, memory and lock contention.",
        "Draw five simultaneous requests against four connections. Separate time waiting for the pool, SQL execution and response delivery.",
      ],
    ],
  ],
  [
    "07 · System design",
    [
      [
        "design1",
        "Caching and invalidation",
        "How can a grocery list stay fast without silently serving stale data?",
        "Cache a snapshot with its household identity and version. Check versions before reuse and refresh when they change. Expiry limits staleness but does not provide immediate consistency.",
        "Design cache keys for two households. Show what happens when a member leaves and how to prevent a stale list from appearing.",
      ],
      [
        "design2",
        "Queues and backpressure",
        "What happens if producers submit work faster than consumers can process it?",
        "A queue absorbs a temporary burst. Sustained overload grows wait time and memory. Bound the queue, limit concurrency and decide when to reject, defer or coalesce work.",
        "At 12 arrivals and 8 completions per second, calculate the backlog after 30 seconds. Choose a queue limit and explain the user experience.",
      ],
      [
        "design3",
        "Load balancing and stateless services",
        "What breaks if consecutive requests reach different app instances?",
        "A load balancer distributes requests. Instance-local sessions or locks may disagree across instances. Shared authoritative state, health checks and graceful draining allow requests to move between instances.",
        "Sketch a hypothetical second Deeksha instance. Identify where session, grocery and pending UI state should live.",
      ],
      [
        "design4",
        "Replication and partitioning",
        "When would you copy data versus divide it across database nodes?",
        "Replication maintains copies to improve availability or read capacity. Partitioning distributes subsets for capacity or locality. Replicas can lag, and cross-partition operations can add coordination costs.",
        "Partition synthetic records by owner, then place a household meal shared by two people. Explain the extra coordination and whether a two-person NAS needs it.",
      ],
    ],
  ],
  [
    "08 · Distributed systems",
    [
      [
        "dist1",
        "Consistency and availability",
        "What can a disconnected client safely promise about a shared edit?",
        "During a network partition, guaranteeing linearizable responses may require refusing some requests. Accepting independent edits keeps clients available but requires reconciliation. The product must distinguish pending edits from confirmed saves.",
        "Draw two isolated replicas receiving opposing grocery updates. Compare rejecting writes with accepting tentative edits.",
      ],
      [
        "dist2",
        "Consensus and quorums",
        "Why does a three-member majority system need two votes?",
        "Any two majorities intersect. Consensus protocols combine quorum intersection with election and log rules so committed decisions survive leader changes. A lone member cannot form a majority.",
        "Partition three nodes into groups of two and one. Identify which side can make progress and what the isolated node must do on return.",
      ],
      [
        "dist3",
        "Idempotency and retries",
        "How can a client retry a ride save after losing the response without creating a duplicate?",
        "Use a stable operation identifier scoped to the caller. Store the outcome atomically with the write. A retry of the same operation can return that outcome. Reject conflicting reuse of the identifier.",
        "Simulate commit followed by a lost response. Draw what happens when the same request is retried and when a genuinely new ride is submitted.",
      ],
      [
        "dist4",
        "Eventual consistency and stale replies",
        "How can a single-threaded UI disagree with a correct database?",
        "Replies may arrive out of order. Keep confirmed snapshots separate from pending taps. Once a snapshot includes an acknowledged tap, stop applying that tap over later changes. Preserve any newer pending choice.",
        "A checks milk. Delay the successful reply, let B uncheck it and refresh A. Release the reply. Explain why both screens should converge without another write.",
      ],
    ],
  ],
  [
    "09 · Performance engineering",
    [
      [
        "perf1",
        "Latency and throughput",
        "Why can throughput improve while users wait longer?",
        "Throughput counts completed operations per unit time. Latency measures elapsed time per operation. Larger batches or longer queues may improve utilization while increasing individual waits. Tail percentiles expose slow requests.",
        "Sort 100 synthetic durations with five slow requests. Compare the median and nearest-rank p99, then explain what the average hides.",
      ],
      [
        "perf2",
        "CPU profiling and event-loop delay",
        "How would you distinguish slow JavaScript from slow SQL?",
        "Time the request stages and compare CPU profiles, event-loop delay, pool wait and database duration. Long synchronous work delays unrelated callbacks. Slow SQL can leave the JavaScript thread relatively idle.",
        "Sketch two traces with identical 500 ms response times. Put the delay in synchronous computation in one and database waiting in the other.",
      ],
      [
        "perf3",
        "Memory and descriptor leaks",
        "How would you diagnose rising memory after every request?",
        "Compare heap usage after comparable workloads, process resident size, open descriptors and retained-object paths. Native buffers can grow outside the JavaScript heap. A one-time increase may reflect caching.",
        "Design three experiments to distinguish a growing map, an unclosed socket and a bounded cache. State which measurement would falsify each guess.",
      ],
      [
        "perf4",
        "Bottlenecks and capacity planning",
        "How do you decide whether to optimize a query or add CPU?",
        "Measure demand and saturation at each resource. Optimize the limiting stage first and repeat the same workload. Increasing capacity elsewhere may only enlarge the queue.",
        "A report spends 20 ms in JavaScript and 180 ms in SQL. Compare the end-to-end impact of halving each stage separately.",
      ],
    ],
  ],
  [
    "10 · Production engineering",
    [
      [
        "ops1",
        "Docker and resource limits",
        "How does a container differ from a virtual machine?",
        "A Linux container isolates processes while sharing the host kernel. Namespaces control visibility and cgroups limit resources. A virtual machine has its own guest kernel. Writable container layers are a poor place for durable records.",
        "Draw the app and database containers. Label the 256 MiB and 384 MiB memory limits, half-CPU allocations and persistent database volume.",
      ],
      [
        "ops2",
        "Observability and incident diagnosis",
        "How would you investigate a slow save without exposing private data?",
        "Metrics reveal trends, structured logs record events, and traces connect stages of a request. Use correlation IDs, durations and outcomes. Avoid recording private content or credentials.",
        "Design a trace for a synthetic meal save with pool wait, SQL time and response status. List the fields you would exclude.",
      ],
      [
        "ops3",
        "Deployment and rollback",
        "How do you deploy a schema change while old clients may still be open?",
        "Introduce compatible fields first, transition readers and writers, then remove obsolete behavior after migration. Check health and compatibility before expanding rollout. An old binary may fail against an incompatible schema.",
        "Plan a rollout for a new grocery tap field. Test an older open tab, a fresh tab and a rollback against a disposable database.",
      ],
      [
        "ops4",
        "Backups and failure recovery",
        "How do you prove a backup is usable?",
        "Define acceptable data loss and downtime. Restore into an isolated environment, verify records, permissions and attachments, and measure recovery time. A successful backup job alone cannot prove recovery.",
        "Write a recovery drill for two synthetic accounts. Check private logs, shared meals and media after a simulated disk failure.",
      ],
    ],
  ],
];

export function missingLessons(records: Rec[]): Rec<"topic">[] {
  const existing = new Set(
    records
      .filter((record) => record.kind === "topic")
      .map((record) => record.id),
  );
  return modules
    .flatMap(([subject, lessons]) =>
      lessons.map(([key, title, cue, answer, exercise]): Rec<"topic"> => ({
        kind: "topic",
        id: "systems-" + key,
        parent: null,
        archived: false,
        body: {
          subject,
          title,
          cue,
          answer,
          exercise,
          learned: "",
          minutes: 25,
          confidence: null,
          notebook: "",
          link: "",
          mistakes: "",
        },
      })),
    )
    .filter((topic) => !existing.has(topic.id));
}
