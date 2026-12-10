import com.sun.net.httpserver.HttpServer;
import com.sun.net.httpserver.HttpHandler;
import com.sun.net.httpserver.HttpExchange;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;

public class CalculatorApp {

    public static void main(String[] args) throws IOException {
        HttpServer server = HttpServer.create(new InetSocketAddress(8080), 0);

        // Serves the calculator web page
        server.createContext("/", exchange -> {
            String html =
                "<!DOCTYPE html><html><head><title>Java Calculator</title>" +
                "<style>" +
                "body{font-family:Arial;display:flex;justify-content:center;align-items:center;height:100vh;background:#222;}" +
                ".calc{background:#333;padding:25px;border-radius:12px;box-shadow:0 0 20px rgba(0,0,0,0.5);}" +
                "input,select,button{font-size:18px;padding:10px;margin:5px;border-radius:6px;border:none;}" +
                "button{background:#4CAF50;color:white;cursor:pointer;width:100%;}" +
                "button:hover{background:#45a049;}" +
                "#result{color:#4CAF50;font-size:24px;text-align:center;margin-top:15px;font-weight:bold;}" +
                "</style></head><body>" +
                "<div class='calc'>" +
                "<h2 style='color:white;text-align:center;'>Java Calculator</h2>" +
                "<form action='/calculate' method='post'>" +
                "<input type='number' step='any' name='a' placeholder='First number' required>" +
                "<select name='op'>" +
                "<option value='+'>+</option><option value='-'>-</option>" +
                "<option value='*'>&times;</option><option value='/'>÷</option>" +
                "</select>" +
                "<input type='number' step='any' name='b' placeholder='Second number' required>" +
                "<button type='submit'>Calculate</button>" +
                "</form>" +
                "<div id='result'></div>" +
                "</div></body></html>";
            byte[] bytes = html.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "text/html; charset=UTF-8");
            exchange.sendResponseHeaders(200, bytes.length);
            try (OutputStream os = exchange.getResponseBody()) { os.write(bytes); }
        });

        // Performs the actual calculation on the Java side
        server.createContext("/calculate", (HttpHandler) exchange -> {
            String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            double result = Double.NaN;
            String errorText = "";
            try {
                String[] pairs = body.split("&");
                double a = 0, b = 0;
                String op = "+";
                for (String pair : pairs) {
                    String[] kv = pair.split("=", 2);
                    String key = URLDecoder.decode(kv[0], StandardCharsets.UTF_8);
                    String value = kv.length > 1 ? URLDecoder.decode(kv[1], StandardCharsets.UTF_8) : "";
                    if (key.equals("a")) a = Double.parseDouble(value);
                    else if (key.equals("b")) b = Double.parseDouble(value);
                    else if (key.equals("op")) op = value;
                }
                switch (op) {
                    case "+" -> result = a + b;
                    case "-" -> result = a - b;
                    case "*" -> result = a * b;
                    case "/" -> {
                        if (b == 0) throw new ArithmeticException();
                        result = a / b;
                    }
                }
            } catch (Exception e) {
                errorText = "Error: invalid input or division by zero";
            }
            String html = "<!DOCTYPE html><html><head><title>Result</title>" +
                "<style>body{font-family:Arial;background:#222;color:white;text-align:center;padding-top:100px;}" +
                "a{color:#4CAF50;font-size:20px;}</style></head><body>" +
                "<h1>" + (Double.isNaN(result) ? errorText : "Result: " + result) + "</h1>" +
                "<a href='/'>&larr; Back to Calculator</a></body></html>";
            byte[] bytes = html.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "text/html; charset=UTF-8");
            exchange.sendResponseHeaders(200, bytes.length);
            try (OutputStream os = exchange.getResponseBody()) { os.write(bytes); }
        });

        server.setExecutor(null);
        server.start();
        System.out.println("Calculator running at http://localhost:8080");
    }
}
d